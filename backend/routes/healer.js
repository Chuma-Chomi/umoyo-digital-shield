const express = require("express");
const router  = express.Router();
const db      = require("../db/schema");
const { authenticate, authorize } = require("../middleware/auth");

router.use(authenticate, authorize("traditional_healer"));

// ── Helpers ──────────────────────────────────────────────

function getInstitution(userId) {
  return db.prepare("SELECT * FROM institutions WHERE user_id = ?").get(userId);
}

// ── Patient records ───────────────────────────────────────

// POST /api/healer/patients
router.post("/patients", (req, res) => {
  const { symptoms, remedy, outcome, referred } = req.body;
  if (!Array.isArray(symptoms) || symptoms.length === 0) {
    return res.status(400).json({ error: "symptoms array is required" });
  }

  const result = db.prepare(`
    INSERT INTO symptom_logs (user_id, symptoms, remedy, outcome, referred)
    VALUES (?, ?, ?, ?, ?)
  `).run(
    req.user.id,
    JSON.stringify(symptoms),
    remedy  || null,
    outcome || null,
    referred ? 1 : 0
  );

  const log = db.prepare("SELECT * FROM symptom_logs WHERE id = ?").get(result.lastInsertRowid);
  res.json(log);
});

// GET /api/healer/patients
router.get("/patients", (req, res) => {
  const logs = db.prepare(
    "SELECT * FROM symptom_logs WHERE user_id = ? ORDER BY recorded_at DESC LIMIT 100"
  ).all(req.user.id);
  res.json(logs);
});

// GET /api/healer/patients/stats  (must come before /patients/:id style routes)
router.get("/patients/stats", (req, res) => {
  const thisMonth = db.prepare(`
    SELECT * FROM symptom_logs
    WHERE user_id = ? AND strftime('%Y-%m', recorded_at) = strftime('%Y-%m', 'now')
  `).all(req.user.id);

  const total    = thisMonth.length;
  const referred = thisMonth.filter(l => l.referred === 1).length;

  const symCount = {};
  for (const log of thisMonth) {
    let syms = [];
    try { syms = JSON.parse(log.symptoms); } catch { /* ignore */ }
    for (const s of syms) symCount[s] = (symCount[s] || 0) + 1;
  }

  const topSymptoms = Object.entries(symCount)
    .sort((a, b) => b[1] - a[1])
    .slice(0, 5)
    .map(([symptom, count]) => ({ symptom, count }));

  res.json({
    total,
    referred,
    most_common:  topSymptoms[0]?.symptom || null,
    top_symptoms: topSymptoms,
  });
});

// ── Referrals ─────────────────────────────────────────────

// POST /api/healer/referral
router.post("/referral", (req, res) => {
  const { institution_id, reason, urgency } = req.body;
  if (!institution_id) return res.status(400).json({ error: "institution_id is required" });

  const clinic = db.prepare(
    "SELECT * FROM institutions WHERE id = ? AND type = 'clinic'"
  ).get(Number(institution_id));
  if (!clinic) return res.status(404).json({ error: "Clinic not found" });

  db.prepare(`
    INSERT INTO audit_logs (user_id, action, table_name, record_id, new_value)
    VALUES (?, 'referral', 'institutions', ?, ?)
  `).run(
    req.user.id,
    Number(institution_id),
    JSON.stringify({ reason: reason || null, urgency: urgency || "Medium" })
  );

  res.json({ success: true, clinic_name: clinic.name });
});

// ── Clinics ───────────────────────────────────────────────

// GET /api/healer/clinics
router.get("/clinics", (req, res) => {
  const inst = getInstitution(req.user.id);
  if (!inst) return res.status(404).json({ error: "Institution not found" });

  const clinics = db.prepare(`
    SELECT i.*,
           COUNT(m.id) AS medicine_count,
           d.name      AS district_name
    FROM institutions i
    LEFT JOIN medicines m ON m.institution_id = i.id AND m.status IN ('available','low')
    LEFT JOIN districts d ON d.id = i.district_id
    WHERE i.type = 'clinic' AND i.district_id = ?
    GROUP BY i.id
    ORDER BY i.name
  `).all(inst.district_id);

  res.json(clinics);
});

// ── Illness reports ───────────────────────────────────────

// POST /api/healer/illness-report
router.post("/illness-report", (req, res) => {
  const inst = getInstitution(req.user.id);
  if (!inst) return res.status(404).json({ error: "Institution not found" });

  const description   = String(req.body.description || "").trim().slice(0, 1000);
  const { symptom_count } = req.body;
  const area          = String(req.body.area        || "").trim().slice(0, 200) || null;

  if (!description) return res.status(400).json({ error: "description is required" });

  const fullDesc = symptom_count
    ? `${description} (Approx. ${Number(symptom_count)} people affected)`
    : description;

  const result = db.prepare(`
    INSERT INTO outbreak_alerts (district_id, alert_level, description, status, affected_area, confirmed_by)
    VALUES (?, 'watch', ?, 'active', ?, ?)
  `).run(inst.district_id, fullDesc, area || null, req.user.id);

  const alert = db.prepare("SELECT * FROM outbreak_alerts WHERE id = ?").get(result.lastInsertRowid);
  res.json(alert);
});

// GET /api/healer/illness-reports
router.get("/illness-reports", (req, res) => {
  const inst = getInstitution(req.user.id);
  if (!inst) return res.status(404).json({ error: "Institution not found" });

  const alerts = db.prepare(`
    SELECT * FROM outbreak_alerts
    WHERE confirmed_by = ?
    ORDER BY triggered_at DESC
  `).all(req.user.id);

  res.json(alerts);
});

// ── Profile ───────────────────────────────────────────────

// GET /api/healer/profile
router.get("/profile", (req, res) => {
  const inst = getInstitution(req.user.id);
  if (!inst) return res.status(404).json({ error: "Institution not found" });

  const district = db.prepare(`
    SELECT d.name AS district_name, p.name AS province_name
    FROM districts d JOIN provinces p ON p.id = d.province_id
    WHERE d.id = ?
  `).get(inst.district_id);

  res.json({ ...inst, ...district });
});

// PUT /api/healer/profile
router.put("/profile", (req, res) => {
  const inst = getInstitution(req.user.id);
  if (!inst) return res.status(404).json({ error: "Institution not found" });

  const { specialisation, operating_hours, contact_phone, address } = req.body;

  db.prepare(`
    UPDATE institutions
    SET specialisation=?, operating_hours=?, contact_phone=?, address=?
    WHERE id=?
  `).run(
    specialisation  ?? inst.specialisation,
    operating_hours ?? inst.operating_hours,
    contact_phone   ?? inst.contact_phone,
    address         ?? inst.address,
    inst.id
  );

  const updated = db.prepare("SELECT * FROM institutions WHERE id = ?").get(inst.id);
  const district = db.prepare(`
    SELECT d.name AS district_name, p.name AS province_name
    FROM districts d JOIN provinces p ON p.id = d.province_id
    WHERE d.id = ?
  `).get(updated.district_id);

  res.json({ ...updated, ...district });
});

// ── Verification ──────────────────────────────────────────

// GET /api/healer/verification
router.get("/verification", (req, res) => {
  const inst = getInstitution(req.user.id);
  if (!inst) return res.status(404).json({ error: "Institution not found" });

  const verification = db.prepare(`
    SELECT * FROM verification_status
    WHERE institution_id = ?
    ORDER BY submitted_at DESC
    LIMIT 1
  `).get(inst.id);

  res.json(verification || null);
});

// POST /api/healer/verification/submit
router.post("/verification/submit", (req, res) => {
  const inst = getInstitution(req.user.id);
  if (!inst) return res.status(404).json({ error: "Institution not found" });

  const { registration_number, district_approval_code } = req.body;
  if (!registration_number?.trim()) {
    return res.status(400).json({ error: "registration_number is required" });
  }

  const pending = db.prepare(
    "SELECT id FROM verification_status WHERE institution_id = ? AND status = 'pending'"
  ).get(inst.id);
  if (pending) return res.status(409).json({ error: "A pending verification request already exists" });

  db.prepare(`
    UPDATE institutions SET registration_number = ?, district_approval_code = ? WHERE id = ?
  `).run(registration_number.trim(), district_approval_code?.trim() || null, inst.id);

  const result = db.prepare(`
    INSERT INTO verification_status (institution_id, submitted_by, status)
    VALUES (?, ?, 'pending')
  `).run(inst.id, req.user.id);

  const verification = db.prepare(
    "SELECT * FROM verification_status WHERE id = ?"
  ).get(result.lastInsertRowid);

  res.json(verification);
});

module.exports = router;
