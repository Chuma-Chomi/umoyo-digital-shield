const express = require("express");
const router  = express.Router();
const db      = require("../db/schema");
const { authorize } = require("../middleware/auth");
const bcrypt  = require("bcryptjs");
const fs      = require("fs");
const path    = require("path");
const { logAudit } = require("../utils/audit");
const { runOutbreakDetection, readState } = require("../services/outbreakEngine");

// Ensure notifications columns exist
for (const sql of [
  "ALTER TABLE notifications ADD COLUMN sent_by INTEGER",
  "ALTER TABLE notifications ADD COLUMN recipient_count INTEGER",
  "ALTER TABLE notifications ADD COLUMN target TEXT",
]) {
  try { db.prepare(sql).run(); } catch { /* already exists */ }
}

router.use(authorize("system_admin"));

const DB_PATH  = path.join(__dirname, "../db/umoyo.db");
const LOG_PATH = path.join(__dirname, "../logs/error.log");

const VALID_ROLES = [
  "community_member", "school_coordinator", "clinic_admin",
  "market_vendor", "traditional_healer", "district_officer", "system_admin",
];

// ── Users ──────────────────────────────────────────────────

// GET /api/admin/users
router.get("/users", (req, res) => {
  const page   = Math.max(1, Number(req.query.page)  || 1);
  const limit  = Math.min(10000, Math.max(1, Number(req.query.limit) || 20));
  const offset = (page - 1) * limit;

  const total = db.prepare("SELECT COUNT(*) AS n FROM users").get().n;
  const users = db.prepare(`
    SELECT u.id, u.full_name, u.phone, u.email, u.role, u.is_active,
           u.created_at, u.last_login,
           p.name AS province_name, d.name AS district_name
    FROM users u
    LEFT JOIN provinces p ON p.id = u.province_id
    LEFT JOIN districts d ON d.id = u.district_id
    ORDER BY u.created_at DESC
    LIMIT ? OFFSET ?
  `).all(limit, offset);

  res.json({ users, total, page, limit, pages: Math.ceil(total / limit) });
});

// GET /api/admin/users/search?q=
router.get("/users/search", (req, res) => {
  const q = (req.query.q || "").trim();
  if (!q) return res.json([]);

  const users = db.prepare(`
    SELECT u.id, u.full_name, u.phone, u.email, u.role, u.is_active,
           u.created_at, u.last_login,
           p.name AS province_name, d.name AS district_name
    FROM users u
    LEFT JOIN provinces p ON p.id = u.province_id
    LEFT JOIN districts d ON d.id = u.district_id
    WHERE u.full_name LIKE ? OR u.phone LIKE ?
    ORDER BY u.full_name
    LIMIT 50
  `).all(`%${q}%`, `%${q}%`);

  res.json(users);
});

// PUT /api/admin/users/:id/toggle-active
router.put("/users/:id/toggle-active", (req, res) => {
  const uid  = Number(req.params.id);
  const user = db.prepare("SELECT id, is_active FROM users WHERE id = ?").get(uid);
  if (!user) return res.status(404).json({ error: "User not found" });

  const newActive = user.is_active ? 0 : 1;
  db.prepare("UPDATE users SET is_active = ? WHERE id = ?").run(newActive, uid);
  logAudit(req.user.id, newActive ? "activate_user" : "deactivate_user", "users", uid,
    { is_active: user.is_active }, { is_active: newActive });

  res.json({ id: uid, is_active: newActive });
});

// PUT /api/admin/users/:id/role
router.put("/users/:id/role", (req, res) => {
  const uid    = Number(req.params.id);
  const { role } = req.body;
  if (!VALID_ROLES.includes(role)) return res.status(400).json({ error: "Invalid role" });

  const user = db.prepare("SELECT id, role FROM users WHERE id = ?").get(uid);
  if (!user) return res.status(404).json({ error: "User not found" });

  db.prepare("UPDATE users SET role = ? WHERE id = ?").run(role, uid);
  logAudit(req.user.id, "change_role", "users", uid, { role: user.role }, { role });

  res.json({ id: uid, role });
});

// POST /api/admin/users/:id/reset-password
router.post("/users/:id/reset-password", (req, res) => {
  const uid = Number(req.params.id);
  const { password } = req.body;
  if (!password || password.length < 8) {
    return res.status(400).json({ error: "Password must be at least 8 characters" });
  }

  const user = db.prepare("SELECT id FROM users WHERE id = ?").get(uid);
  if (!user) return res.status(404).json({ error: "User not found" });

  const hash = bcrypt.hashSync(password, 10);
  db.prepare("UPDATE users SET password_hash = ? WHERE id = ?").run(hash, uid);
  logAudit(req.user.id, "reset_password", "users", uid, null, null);

  res.json({ success: true });
});

// ── Institutions ───────────────────────────────────────────

// GET /api/admin/institutions
router.get("/institutions", (req, res) => {
  const { province_id, district_id } = req.query;

  let query = `
    SELECT i.*,
           d.name AS district_name, p.name AS province_name,
           u.full_name AS owner_name, u.phone AS owner_phone,
           vs.status AS verification_status, vs.submitted_at
    FROM institutions i
    JOIN users u ON u.id = i.user_id
    LEFT JOIN districts d ON d.id = i.district_id
    LEFT JOIN provinces p ON p.id = d.province_id
    LEFT JOIN (
      SELECT institution_id, status, submitted_at
      FROM verification_status
      WHERE id IN (SELECT MAX(id) FROM verification_status GROUP BY institution_id)
    ) vs ON vs.institution_id = i.id
    WHERE 1=1
  `;
  const params = [];

  if (district_id) {
    query += " AND i.district_id = ?";
    params.push(Number(district_id));
  } else if (province_id) {
    query += " AND d.province_id = ?";
    params.push(Number(province_id));
  }

  query += " ORDER BY p.name, d.name, i.type, i.name LIMIT 100";
  res.json(db.prepare(query).all(...params));
});

// POST /api/admin/institutions/:id/verify
router.post("/institutions/:id/verify", (req, res) => {
  const instId = Number(req.params.id);
  const inst   = db.prepare("SELECT * FROM institutions WHERE id = ?").get(instId);
  if (!inst) return res.status(404).json({ error: "Institution not found" });

  db.prepare(
    "UPDATE institutions SET verified = 1, verification_date = CURRENT_TIMESTAMP WHERE id = ?"
  ).run(instId);

  const existing = db.prepare(
    "SELECT id FROM verification_status WHERE institution_id = ? ORDER BY id DESC LIMIT 1"
  ).get(instId);

  if (existing) {
    db.prepare(`
      UPDATE verification_status
      SET status = 'approved', approved_by = ?, approved_at = CURRENT_TIMESTAMP
      WHERE id = ?
    `).run(req.user.id, existing.id);
  } else {
    db.prepare(`
      INSERT INTO verification_status (institution_id, submitted_by, approved_by, status, approved_at)
      VALUES (?, ?, ?, 'approved', CURRENT_TIMESTAMP)
    `).run(instId, req.user.id, req.user.id);
  }

  logAudit(req.user.id, "verify_institution", "institutions", instId, { verified: 0 }, { verified: 1 });
  res.json(db.prepare("SELECT * FROM institutions WHERE id = ?").get(instId));
});

// POST /api/admin/institutions/:id/revoke
router.post("/institutions/:id/revoke", (req, res) => {
  const instId = Number(req.params.id);
  const inst   = db.prepare("SELECT id FROM institutions WHERE id = ?").get(instId);
  if (!inst) return res.status(404).json({ error: "Institution not found" });

  db.prepare("UPDATE institutions SET verified = 0 WHERE id = ?").run(instId);
  logAudit(req.user.id, "revoke_institution", "institutions", instId, { verified: 1 }, { verified: 0 });
  res.json({ success: true });
});

// ── System ─────────────────────────────────────────────────

// GET /api/admin/system/stats
router.get("/system/stats", (req, res) => {
  const totalUsers           = db.prepare("SELECT COUNT(*) AS n FROM users").get().n;
  const activeUsers          = db.prepare("SELECT COUNT(*) AS n FROM users WHERE is_active = 1").get().n;
  const totalInstitutions    = db.prepare("SELECT COUNT(*) AS n FROM institutions").get().n;
  const verifiedInstitutions = db.prepare("SELECT COUNT(*) AS n FROM institutions WHERE verified = 1").get().n;
  const totalSicknessReports = db.prepare("SELECT COUNT(*) AS n FROM sickness_reports").get().n;
  const totalMedicines       = db.prepare("SELECT COUNT(*) AS n FROM medicines").get().n;
  const totalMealPlans       = db.prepare("SELECT COUNT(*) AS n FROM meal_plans").get().n;

  let dbSize = null;
  try { dbSize = fs.statSync(DB_PATH).size; } catch {}

  res.json({
    totalUsers, activeUsers, totalInstitutions, verifiedInstitutions,
    totalSicknessReports, totalMedicines, totalMealPlans, dbSize,
  });
});

// GET /api/admin/audit-logs
router.get("/audit-logs", (req, res) => {
  const page   = Math.max(1, Number(req.query.page)  || 1);
  const limit  = Math.min(100, Number(req.query.limit) || 50);
  const offset = (page - 1) * limit;

  const total = db.prepare("SELECT COUNT(*) AS n FROM audit_logs").get().n;
  const logs  = db.prepare(`
    SELECT al.*, u.full_name AS user_name
    FROM audit_logs al
    LEFT JOIN users u ON u.id = al.user_id
    ORDER BY al.timestamp DESC
    LIMIT ? OFFSET ?
  `).all(limit, offset);

  res.json({ logs, total, page, limit });
});

// GET /api/admin/error-logs
router.get("/error-logs", (req, res) => {
  try {
    const dir = path.dirname(LOG_PATH);
    if (!fs.existsSync(dir)) fs.mkdirSync(dir, { recursive: true });
    if (!fs.existsSync(LOG_PATH)) fs.writeFileSync(LOG_PATH, "");

    const lines = fs.readFileSync(LOG_PATH, "utf8")
      .split("\n")
      .filter(Boolean)
      .slice(-50);

    res.json({ lines });
  } catch (e) {
    res.json({ lines: [], error: e.message });
  }
});

// ── Broadcast ──────────────────────────────────────────────

// POST /api/admin/broadcast
router.post("/broadcast", (req, res) => {
  const { title, message, type = "info", province_id, district_id } = req.body;
  if (!title?.trim())   return res.status(400).json({ error: "title is required" });
  if (!message?.trim()) return res.status(400).json({ error: "message is required" });
  if (!["info", "warning", "critical"].includes(type)) {
    return res.status(400).json({ error: "type must be info, warning, or critical" });
  }

  let query  = "SELECT id, district_id FROM users WHERE is_active = 1";
  const params = [];

  if (district_id) {
    query += " AND district_id = ?";
    params.push(Number(district_id));
  } else if (province_id) {
    query += " AND province_id = ?";
    params.push(Number(province_id));
  }

  const recipients  = db.prepare(query).all(...params);
  const targetLabel = district_id
    ? `district:${district_id}`
    : province_id
    ? `province:${province_id}`
    : "system_all";

  const insertNotif = db.prepare(`
    INSERT INTO notifications (user_id, district_id, title, message, type, sent_by)
    VALUES (?, ?, ?, ?, ?, ?)
  `);

  db.transaction(() => {
    for (const u of recipients) {
      insertNotif.run(u.id, u.district_id || null, title.trim(), message.trim(), type, req.user.id);
    }
    db.prepare(`
      INSERT INTO notifications (user_id, title, message, type, sent_by, recipient_count, target)
      VALUES (NULL, ?, ?, ?, ?, ?, ?)
    `).run(title.trim(), message.trim(), type, req.user.id, recipients.length, targetLabel);
  })();

  logAudit(req.user.id, "broadcast", "notifications", null, null,
    { title, recipient_count: recipients.length, target: targetLabel });

  res.json({ success: true, recipient_count: recipients.length });
});

// GET /api/admin/broadcast/sent
router.get("/broadcast/sent", (req, res) => {
  const rows = db.prepare(`
    SELECT n.id, n.title, n.message, n.type, n.target, n.recipient_count, n.created_at,
           u.full_name AS sent_by_name
    FROM notifications n
    LEFT JOIN users u ON u.id = n.sent_by
    WHERE n.user_id IS NULL AND n.sent_by IS NOT NULL
    ORDER BY n.created_at DESC LIMIT 20
  `).all();
  res.json(rows);
});

// ── Data Management ────────────────────────────────────────

// GET /api/admin/backup-info
router.get("/backup-info", (req, res) => {
  try {
    const stats = fs.statSync(DB_PATH);
    res.json({ size: stats.size, last_modified: stats.mtime });
  } catch {
    res.status(500).json({ error: "Could not read database info" });
  }
});

// ── Verifications ──────────────────────────────────────────

// GET /api/admin/verifications/pending
router.get("/verifications/pending", (req, res) => {
  const rows = db.prepare(`
    SELECT vs.id, vs.institution_id, vs.submitted_at, vs.status,
           i.name AS institution_name, i.type, i.registration_number,
           i.district_approval_code,
           u.full_name AS owner_name, u.phone AS owner_phone,
           d.name AS district_name, p.name AS province_name
    FROM verification_status vs
    JOIN institutions i ON i.id = vs.institution_id
    JOIN users u ON u.id = i.user_id
    LEFT JOIN districts d ON d.id = i.district_id
    LEFT JOIN provinces p ON p.id = d.province_id
    WHERE vs.status = 'pending'
    ORDER BY vs.submitted_at ASC
  `).all();
  res.json(rows);
});

// POST /api/admin/institutions/:id/reject
router.post("/institutions/:id/reject", (req, res) => {
  const instId = Number(req.params.id);
  const { reason } = req.body;
  if (!reason?.trim()) return res.status(400).json({ error: "rejection_reason is required" });

  const inst = db.prepare("SELECT id FROM institutions WHERE id = ?").get(instId);
  if (!inst) return res.status(404).json({ error: "Institution not found" });

  const existing = db.prepare(
    "SELECT id FROM verification_status WHERE institution_id = ? ORDER BY id DESC LIMIT 1"
  ).get(instId);

  if (existing) {
    db.prepare(`
      UPDATE verification_status
      SET status = 'rejected', approved_by = ?, approved_at = CURRENT_TIMESTAMP, rejection_reason = ?
      WHERE id = ?
    `).run(req.user.id, reason.trim(), existing.id);
  } else {
    db.prepare(`
      INSERT INTO verification_status
        (institution_id, submitted_by, approved_by, status, approved_at, rejection_reason)
      VALUES (?, ?, ?, 'rejected', CURRENT_TIMESTAMP, ?)
    `).run(instId, req.user.id, req.user.id, reason.trim());
  }

  logAudit(req.user.id, "reject_institution", "institutions", instId, null, { reason: reason.trim() });
  res.json({ success: true });
});

// ── Outbreak Engine ────────────────────────────────────────

// GET /api/admin/outbreak/status
router.get("/outbreak/status", (req, res) => {
  res.json(readState());
});

// POST /api/admin/outbreak/run
router.post("/outbreak/run", (req, res) => {
  runOutbreakDetection();
  res.json({ message: "Outbreak detection run triggered", last_run: readState().last_run });
});

// DELETE /api/admin/test-data
router.delete("/test-data", (req, res) => {
  const users = db.prepare("SELECT id FROM users WHERE phone LIKE '09700000%'").all();
  if (users.length === 0) return res.json({ deleted: 0 });

  const ids = users.map(u => u.id);

  db.transaction(() => {
    for (const id of ids) {
      db.prepare("DELETE FROM symptom_logs   WHERE user_id = ?").run(id);
      db.prepare("DELETE FROM meal_plans     WHERE user_id = ?").run(id);
      db.prepare("DELETE FROM notifications  WHERE user_id = ?").run(id);
      db.prepare("DELETE FROM family_members WHERE user_id = ?").run(id);
    }
    db.prepare("DELETE FROM users WHERE phone LIKE '09700000%'").run();
  })();

  logAudit(req.user.id, "delete_test_data", "users", null, null, { deleted_count: ids.length });
  res.json({ deleted: ids.length });
});

module.exports = router;
