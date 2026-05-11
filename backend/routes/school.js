const express = require("express");
const router  = express.Router();
const db      = require("../db/schema");
const { authenticate, authorize } = require("../middleware/auth");

router.use(authenticate, authorize("school_coordinator"));

function getInstitution(userId) {
  return db.prepare("SELECT * FROM institutions WHERE user_id = ?").get(userId);
}

// POST /api/school/sickness-reports
router.post("/sickness-reports", (req, res) => {
  const inst = getInstitution(req.user.id);
  if (!inst) return res.status(404).json({ error: "No school institution linked to your account. Contact your system admin." });

  const sick_count  = Number(req.body.sick_count);
  if (isNaN(sick_count) || sick_count < 0) {
    return res.status(400).json({ error: "sick_count must be a non-negative number" });
  }

  const grade      = String(req.body.grade      || "").trim().slice(0, 50)   || null;
  const class_name = String(req.body.class_name || "").trim().slice(0, 100)  || null;
  const notes      = String(req.body.notes      || "").trim().slice(0, 500)  || null;

  const result = db.prepare(`
    INSERT INTO sickness_reports (school_institution_id, sick_count, grade, class_name, reported_by, notes)
    VALUES (?, ?, ?, ?, ?, ?)
  `).run(inst.id, sick_count, grade, class_name, req.user.id, notes);

  const report = db.prepare("SELECT * FROM sickness_reports WHERE id = ?").get(result.lastInsertRowid);
  res.json(report);
});

// GET /api/school/sickness-reports
router.get("/sickness-reports", (req, res) => {
  const inst = getInstitution(req.user.id);
  if (!inst) return res.status(404).json({ error: "Institution not found" });

  const reports = db.prepare(`
    SELECT * FROM sickness_reports
    WHERE school_institution_id = ?
    ORDER BY report_date DESC, id DESC
    LIMIT 30
  `).all(inst.id);
  res.json(reports);
});

// GET /api/school/trends  — daily sick totals over last 28 days
router.get("/trends", (req, res) => {
  const inst = getInstitution(req.user.id);
  if (!inst) return res.status(404).json({ error: "Institution not found" });

  const rows = db.prepare(`
    SELECT report_date, SUM(sick_count) AS total_sick
    FROM sickness_reports
    WHERE school_institution_id = ? AND report_date >= date('now', '-28 days')
    GROUP BY report_date
    ORDER BY report_date
  `).all(inst.id);
  res.json(rows);
});

// GET /api/school/alerts  — active outbreak alerts for the district
router.get("/alerts", (req, res) => {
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

// GET /api/school/stats
router.get("/stats", (req, res) => {
  const inst = getInstitution(req.user.id);
  if (!inst) return res.status(404).json({ error: "Institution not found" });

  const thisWeek = db.prepare(`
    SELECT COALESCE(SUM(sick_count), 0) AS total
    FROM sickness_reports
    WHERE school_institution_id = ? AND report_date >= date('now', '-7 days')
  `).get(inst.id).total;

  const thisMonth = db.prepare(`
    SELECT COALESCE(SUM(sick_count), 0) AS total
    FROM sickness_reports
    WHERE school_institution_id = ? AND report_date >= date('now', '-30 days')
  `).get(inst.id).total;

  const reportCount = db.prepare(
    "SELECT COUNT(*) AS n FROM sickness_reports WHERE school_institution_id = ?"
  ).get(inst.id).n;

  res.json({ thisWeek, thisMonth, reportCount, school: inst.name });
});

module.exports = router;
