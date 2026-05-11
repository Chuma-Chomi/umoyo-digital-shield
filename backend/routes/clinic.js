const express  = require("express");
const router   = express.Router();
const bcrypt   = require("bcryptjs");
const db       = require("../db/schema");
const { authorize } = require("../middleware/auth");

router.use(authorize("clinic_admin"));

// ── Helpers ──────────────────────────────────────────────

function getInstitution(userId) {
  return db.prepare("SELECT * FROM institutions WHERE user_id = ?").get(userId);
}

function statusFromQty(qty) {
  const n = Number(qty) || 0;
  if (n === 0) return "out";
  if (n < 10)  return "low";
  return "available";
}

// ── Medicine routes ───────────────────────────────────────

// GET /api/clinic/medicines
router.get("/medicines", (req, res) => {
  const inst = getInstitution(req.user.id);
  if (!inst) return res.status(404).json({ error: "Institution not found" });
  const medicines = db.prepare(
    "SELECT * FROM medicines WHERE institution_id = ? ORDER BY name"
  ).all(inst.id);
  res.json(medicines);
});

// GET /api/clinic/medicines/expiring  (must come before /:id routes)
router.get("/medicines/expiring", (req, res) => {
  const inst = getInstitution(req.user.id);
  if (!inst) return res.status(404).json({ error: "Institution not found" });
  const medicines = db.prepare(`
    SELECT * FROM medicines
    WHERE institution_id = ?
      AND expiry_date IS NOT NULL AND expiry_date != ''
      AND DATE(expiry_date) BETWEEN DATE('now') AND DATE('now', '+30 days')
    ORDER BY expiry_date
  `).all(inst.id);
  res.json(medicines);
});

// GET /api/clinic/medicines/low-stock  (must come before /:id routes)
router.get("/medicines/low-stock", (req, res) => {
  const inst = getInstitution(req.user.id);
  if (!inst) return res.status(404).json({ error: "Institution not found" });
  const medicines = db.prepare(
    "SELECT * FROM medicines WHERE institution_id = ? AND status IN ('low','out') ORDER BY status, name"
  ).all(inst.id);
  res.json(medicines);
});

// POST /api/clinic/medicines
router.post("/medicines", (req, res) => {
  const inst = getInstitution(req.user.id);
  if (!inst) return res.status(404).json({ error: "Institution not found" });

  const name       = String(req.body.name       || "").trim().slice(0, 200);
  const category   = String(req.body.category   || "").trim().slice(0, 100) || null;
  const { quantity, expiry_date } = req.body;
  const unit       = String(req.body.unit       || "tablets").trim().slice(0, 50);

  if (!name) return res.status(400).json({ error: "name is required" });

  const qty    = Number(quantity) || 0;
  const status = statusFromQty(qty);

  const result = db.prepare(`
    INSERT INTO medicines (institution_id, name, category, quantity, status, expiry_date, unit)
    VALUES (?, ?, ?, ?, ?, ?, ?)
  `).run(inst.id, name, category, qty, status, expiry_date || null, unit);

  db.prepare(`
    INSERT INTO medicine_stock_logs (medicine_id, previous_qty, new_qty, changed_by, reason)
    VALUES (?, ?, ?, ?, ?)
  `).run(result.lastInsertRowid, 0, qty, req.user.id, "initial stock");

  const medicine = db.prepare("SELECT * FROM medicines WHERE id = ?").get(result.lastInsertRowid);
  res.json(medicine);
});

// PUT /api/clinic/medicines/:id
router.put("/medicines/:id", (req, res) => {
  const inst = getInstitution(req.user.id);
  if (!inst) return res.status(404).json({ error: "Institution not found" });

  const existing = db.prepare(
    "SELECT * FROM medicines WHERE id = ? AND institution_id = ?"
  ).get(Number(req.params.id), inst.id);
  if (!existing) return res.status(404).json({ error: "Medicine not found" });

  const { name, category, quantity, expiry_date, unit } = req.body;
  const qty    = quantity != null ? Number(quantity) : existing.quantity;
  const status = statusFromQty(qty);

  db.prepare(`
    UPDATE medicines
    SET name=?, category=?, quantity=?, status=?, expiry_date=?, unit=?,
        updated_at=CURRENT_TIMESTAMP
    WHERE id=?
  `).run(
    name?.trim()     || existing.name,
    category         ?? existing.category,
    qty,
    status,
    expiry_date      ?? existing.expiry_date,
    unit             ?? existing.unit,
    existing.id
  );

  if (qty !== existing.quantity) {
    db.prepare(`
      INSERT INTO medicine_stock_logs (medicine_id, previous_qty, new_qty, changed_by, reason)
      VALUES (?, ?, ?, ?, ?)
    `).run(existing.id, existing.quantity, qty, req.user.id, "stock update");
  }

  const updated = db.prepare("SELECT * FROM medicines WHERE id = ?").get(existing.id);
  res.json(updated);
});

// DELETE /api/clinic/medicines/:id
router.delete("/medicines/:id", (req, res) => {
  const inst = getInstitution(req.user.id);
  if (!inst) return res.status(404).json({ error: "Institution not found" });

  const result = db.prepare(
    "DELETE FROM medicines WHERE id = ? AND institution_id = ?"
  ).run(Number(req.params.id), inst.id);

  if (result.changes === 0) return res.status(404).json({ error: "Medicine not found" });
  res.json({ success: true });
});

// ── Waiting list ──────────────────────────────────────────

// POST /api/clinic/waiting-list
router.post("/waiting-list", (req, res) => {
  const inst = getInstitution(req.user.id);
  if (!inst) return res.status(404).json({ error: "Institution not found" });

  const { patient_count, estimated_wait_minutes } = req.body;
  if (patient_count == null) return res.status(400).json({ error: "patient_count is required" });

  const result = db.prepare(`
    INSERT INTO waiting_lists (institution_id, patient_count, estimated_wait_minutes)
    VALUES (?, ?, ?)
  `).run(inst.id, Number(patient_count), Number(estimated_wait_minutes) || 0);

  const entry = db.prepare("SELECT * FROM waiting_lists WHERE id = ?").get(result.lastInsertRowid);
  res.json(entry);
});

// GET /api/clinic/waiting-list
router.get("/waiting-list", (req, res) => {
  const inst = getInstitution(req.user.id);
  if (!inst) return res.status(404).json({ error: "Institution not found" });

  const entry = db.prepare(
    "SELECT * FROM waiting_lists WHERE institution_id = ? ORDER BY recorded_at DESC LIMIT 1"
  ).get(inst.id);
  res.json(entry || null);
});

// GET /api/clinic/waiting-list/history
router.get("/waiting-list/history", (req, res) => {
  const inst = getInstitution(req.user.id);
  if (!inst) return res.status(404).json({ error: "Institution not found" });

  const rows = db.prepare(`
    SELECT DATE(recorded_at) AS date, SUM(patient_count) AS count
    FROM waiting_lists
    WHERE institution_id = ? AND DATE(recorded_at) >= DATE('now', '-7 days')
    GROUP BY DATE(recorded_at)
    ORDER BY date
  `).all(inst.id);
  res.json(rows);
});

// ── Patient stats ─────────────────────────────────────────

// GET /api/clinic/patients/stats
router.get("/patients/stats", (req, res) => {
  const inst = getInstitution(req.user.id);
  if (!inst) return res.status(404).json({ error: "Institution not found" });

  const today = db.prepare(`
    SELECT COALESCE(SUM(patient_count), 0) AS count FROM waiting_lists
    WHERE institution_id = ? AND DATE(recorded_at) = DATE('now')
  `).get(inst.id).count;

  const week = db.prepare(`
    SELECT COALESCE(SUM(patient_count), 0) AS count FROM waiting_lists
    WHERE institution_id = ? AND DATE(recorded_at) >= DATE('now', '-7 days')
  `).get(inst.id).count;

  const month = db.prepare(`
    SELECT COALESCE(SUM(patient_count), 0) AS count FROM waiting_lists
    WHERE institution_id = ? AND DATE(recorded_at) >= DATE('now', '-30 days')
  `).get(inst.id).count;

  const daily = db.prepare(`
    SELECT DATE(recorded_at) AS date, SUM(patient_count) AS count
    FROM waiting_lists
    WHERE institution_id = ? AND DATE(recorded_at) >= DATE('now', '-14 days')
    GROUP BY DATE(recorded_at)
    ORDER BY date
  `).all(inst.id);

  res.json({ today, week, month, daily });
});

// ── Sickness reports nearby ───────────────────────────────

// POST /api/clinic/sickness-near
router.post("/sickness-near", (req, res) => {
  const inst = getInstitution(req.user.id);
  if (!inst) return res.status(404).json({ error: "Institution not found" });

  const reports = db.prepare(`
    SELECT sr.*, i.name AS school_name
    FROM sickness_reports sr
    JOIN institutions i ON i.id = sr.school_institution_id
    WHERE i.district_id = ? AND i.type = 'school'
    ORDER BY sr.report_date DESC
    LIMIT 20
  `).all(inst.district_id);
  res.json(reports);
});

// ── Area health ───────────────────────────────────────────

// GET /api/clinic/area-reports
router.get("/area-reports", (req, res) => {
  const inst = getInstitution(req.user.id);
  if (!inst) return res.status(404).json({ error: "Institution not found" });

  const reports = db.prepare(`
    SELECT sr.id, sr.sick_count, sr.report_date, sr.notes, sr.grade, sr.class_name,
           i.name AS school_name
    FROM sickness_reports sr
    JOIN institutions i ON i.id = sr.school_institution_id
    WHERE i.district_id = ? AND i.type = 'school'
    ORDER BY sr.report_date DESC
    LIMIT 30
  `).all(inst.district_id);
  res.json(reports);
});

// GET /api/clinic/area-alerts
router.get("/area-alerts", (req, res) => {
  const inst = getInstitution(req.user.id);
  if (!inst) return res.status(404).json({ error: "Institution not found" });

  const alerts = db.prepare(`
    SELECT oa.*, d.name AS district_name
    FROM outbreak_alerts oa
    JOIN districts d ON d.id = oa.district_id
    WHERE oa.district_id = ? AND oa.status = 'active'
    ORDER BY oa.triggered_at DESC
  `).all(inst.district_id);
  res.json(alerts);
});

// GET /api/clinic/nearby-clinics
router.get("/nearby-clinics", (req, res) => {
  const inst = getInstitution(req.user.id);
  if (!inst) return res.status(404).json({ error: "Institution not found" });

  const clinics = db.prepare(`
    SELECT id, name, address, verified, contact_phone
    FROM institutions
    WHERE district_id = ? AND type = 'clinic' AND id != ?
    ORDER BY name
  `).all(inst.district_id, inst.id);
  res.json(clinics);
});

// ── Staff management ──────────────────────────────────────

// GET /api/clinic/staff
router.get("/staff", (req, res) => {
  const inst = getInstitution(req.user.id);
  if (!inst) return res.status(404).json({ error: "Institution not found" });

  const staff = db.prepare(`
    SELECT u.id, u.full_name, u.phone, u.role, u.is_active, u.created_at
    FROM users u
    JOIN institution_staff ins ON ins.user_id = u.id
    WHERE ins.institution_id = ?
    ORDER BY u.full_name
  `).all(inst.id);
  res.json(staff);
});

// POST /api/clinic/staff
router.post("/staff", (req, res) => {
  const inst = getInstitution(req.user.id);
  if (!inst) return res.status(404).json({ error: "Institution not found" });

  const full_name = String(req.body.full_name || "").trim().slice(0, 100);
  const phone     = String(req.body.phone    || "").trim();
  const password  = String(req.body.password || "");

  if (!full_name) return res.status(400).json({ error: "full_name is required" });
  if (!phone)     return res.status(400).json({ error: "phone is required" });
  if (!password)  return res.status(400).json({ error: "password is required" });
  if (!/^[0-9+]{7,15}$/.test(phone)) return res.status(400).json({ error: "Invalid phone format" });
  if (password.length < 8) return res.status(400).json({ error: "Password must be at least 8 characters" });

  const existing = db.prepare("SELECT id FROM users WHERE phone = ?").get(phone.trim());
  if (existing) return res.status(400).json({ error: "Phone number already registered" });

  const hash = bcrypt.hashSync(password, 10);
  const result = db.prepare(`
    INSERT INTO users (full_name, phone, password_hash, role, district_id, is_active)
    VALUES (?, ?, ?, 'clinic_admin', ?, 1)
  `).run(full_name.trim(), phone.trim(), hash, inst.district_id);

  db.prepare(`
    INSERT INTO institution_staff (institution_id, user_id) VALUES (?, ?)
  `).run(inst.id, result.lastInsertRowid);

  const user = db.prepare(
    "SELECT id, full_name, phone, role, is_active, created_at FROM users WHERE id = ?"
  ).get(result.lastInsertRowid);
  res.json(user);
});

// DELETE /api/clinic/staff/:userId
router.delete("/staff/:userId", (req, res) => {
  const inst = getInstitution(req.user.id);
  if (!inst) return res.status(404).json({ error: "Institution not found" });

  const userId = Number(req.params.userId);
  if (userId === req.user.id) return res.status(400).json({ error: "Cannot deactivate yourself" });

  const link = db.prepare(
    "SELECT id FROM institution_staff WHERE institution_id = ? AND user_id = ?"
  ).get(inst.id, userId);
  if (!link) return res.status(404).json({ error: "Staff member not found" });

  db.prepare("UPDATE users SET is_active = 0 WHERE id = ?").run(userId);
  res.json({ success: true });
});

// ── Report generation ─────────────────────────────────────

// GET /api/clinic/report
router.get("/report", (req, res) => {
  const inst = getInstitution(req.user.id);
  if (!inst) return res.status(404).json({ error: "Institution not found" });

  const { type = "weekly" } = req.query;
  const daysMap = { daily: 1, weekly: 7, monthly: 30 };
  const days = daysMap[type] || 7;
  const cutoff = new Date();
  cutoff.setDate(cutoff.getDate() - days);
  const cutoffStr = cutoff.toISOString().split("T")[0];

  const medicines = db.prepare("SELECT * FROM medicines WHERE institution_id = ?").all(inst.id);
  const lowStock  = medicines.filter(m => m.status === "low" || m.status === "out");
  const outStock  = medicines.filter(m => m.status === "out");

  const patientCount = db.prepare(`
    SELECT COALESCE(SUM(patient_count), 0) AS count FROM waiting_lists
    WHERE institution_id = ? AND DATE(recorded_at) >= ?
  `).get(inst.id, cutoffStr).count;

  res.json({
    clinic_name:     inst.name,
    report_type:     type,
    generated_at:    new Date().toISOString(),
    total_medicines: medicines.length,
    low_stock:       lowStock.map(m => ({ name: m.name, quantity: m.quantity, unit: m.unit, status: m.status })),
    out_of_stock:    outStock.map(m => ({ name: m.name })),
    patient_count:   patientCount,
  });
});

module.exports = router;
