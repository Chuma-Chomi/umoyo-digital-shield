const express = require("express");
const router  = express.Router();
const db      = require("../db/schema");
const { authorize } = require("../middleware/auth");
const { detectNutritionRisk } = require("../services/nutritionEngine");

// Extend notifications table with broadcast-tracking columns
for (const sql of [
  "ALTER TABLE notifications ADD COLUMN sent_by INTEGER",
  "ALTER TABLE notifications ADD COLUMN recipient_count INTEGER",
  "ALTER TABLE notifications ADD COLUMN target TEXT",
]) {
  try { db.prepare(sql).run(); } catch { /* already exists */ }
}

router.use(authorize("district_officer"));

// ── Helpers ──────────────────────────────────────────────

function getDistrictId(userId) {
  const user = db.prepare("SELECT district_id FROM users WHERE id = ?").get(userId);
  return user?.district_id;
}

function toDateStr(d) {
  return d.toISOString().split("T")[0];
}

function getPeriodDates(type, period) {
  if (type === "monthly") {
    const m = period.match(/^(\d{4})-(\d{2})$/);
    if (m) {
      const y = +m[1], mo = +m[2] - 1;
      return [toDateStr(new Date(y, mo, 1)), toDateStr(new Date(y, mo + 1, 0))];
    }
  } else {
    const m = period.match(/^(\d{4})-W(\d{2})$/);
    if (m) {
      const y = +m[1], w = +m[2];
      const jan4     = new Date(y, 0, 4);
      const dow      = (jan4.getDay() + 6) % 7;
      const week1Mon = new Date(jan4.getTime() - dow * 86400000);
      const start    = new Date(week1Mon.getTime() + (w - 1) * 7 * 86400000);
      const end      = new Date(start.getTime() + 6 * 86400000);
      return [toDateStr(start), toDateStr(end)];
    }
  }
  const end   = new Date();
  const start = new Date(end.getTime() - (type === "monthly" ? 30 : 7) * 86400000);
  return [toDateStr(start), toDateStr(end)];
}

function safeJSON(str) {
  try { return JSON.parse(str); } catch { return str.split(",").map(s => s.trim()).filter(Boolean); }
}

// ── Overview ──────────────────────────────────────────────

// GET /api/district/overview
router.get("/overview", (req, res) => {
  const districtId = getDistrictId(req.user.id);
  if (!districtId) return res.status(400).json({ error: "No district assigned to your account" });

  const activeCases = db.prepare(`
    SELECT COALESCE(SUM(sr.sick_count), 0) AS count
    FROM sickness_reports sr
    JOIN institutions i ON i.id = sr.school_institution_id
    WHERE i.district_id = ? AND sr.report_date >= DATE('now', '-7 days')
  `).get(districtId).count;

  const medicineShortages = db.prepare(`
    SELECT COUNT(*) AS count
    FROM medicines m
    JOIN institutions i ON i.id = m.institution_id
    WHERE i.district_id = ? AND m.status IN ('out', 'low')
  `).get(districtId).count;

  const activeAlerts = db.prepare(`
    SELECT COUNT(*) AS count FROM outbreak_alerts
    WHERE district_id = ? AND status = 'active'
  `).get(districtId).count;

  const verifiedInstitutions = db.prepare(`
    SELECT COUNT(*) AS count FROM institutions
    WHERE district_id = ? AND verified = 1
  `).get(districtId).count;

  res.json({ activeCases, medicineShortages, activeAlerts, verifiedInstitutions });
});

// ── Sickness Trends ───────────────────────────────────────

// GET /api/district/sickness-trends
router.get("/sickness-trends", (req, res) => {
  const districtId = getDistrictId(req.user.id);
  if (!districtId) return res.status(400).json({ error: "No district assigned" });

  const days = Math.min(Number(req.query.days) || 56, 90);

  const rows = db.prepare(`
    SELECT sr.report_date, sr.sick_count,
           i.name AS school_name, i.id AS school_id,
           STRFTIME('%Y-W%W', sr.report_date) AS week
    FROM sickness_reports sr
    JOIN institutions i ON i.id = sr.school_institution_id
    WHERE i.district_id = ? AND i.type = 'school'
      AND sr.report_date >= DATE('now', '-' || ? || ' days')
    ORDER BY sr.report_date
  `).all(districtId, days);

  res.json(rows);
});

// ── Medicine Shortages ────────────────────────────────────

// GET /api/district/medicine-shortages
router.get("/medicine-shortages", (req, res) => {
  const districtId = getDistrictId(req.user.id);
  if (!districtId) return res.status(400).json({ error: "No district assigned" });

  const rows = db.prepare(`
    SELECT m.id, m.name, m.category, m.quantity, m.status, m.unit,
           i.id AS clinic_id, i.name AS clinic_name
    FROM medicines m
    JOIN institutions i ON i.id = m.institution_id
    WHERE i.district_id = ? AND i.type = 'clinic' AND m.status IN ('out', 'low')
    ORDER BY i.name, m.status, m.name
  `).all(districtId);

  const grouped = {};
  for (const row of rows) {
    if (!grouped[row.clinic_id]) {
      grouped[row.clinic_id] = {
        clinic_id:   row.clinic_id,
        clinic_name: row.clinic_name,
        medicines:   [],
      };
    }
    grouped[row.clinic_id].medicines.push({
      id: row.id, name: row.name, category: row.category,
      quantity: row.quantity, status: row.status, unit: row.unit,
    });
  }

  res.json(Object.values(grouped));
});

// ── Nutrition Risk ────────────────────────────────────────

// GET /api/district/nutrition-risk
router.get("/nutrition-risk", (req, res) => {
  const districtId = getDistrictId(req.user.id);
  if (!districtId) return res.status(400).json({ error: "No district assigned" });

  const risk_summary = detectNutritionRisk(districtId);

  const at_risk_markets = db.prepare(`
    SELECT i.id AS market_id, i.name AS market_name, i.address,
           COUNT(DISTINCT fa.category) AS available_categories
    FROM institutions i
    LEFT JOIN food_availability fa ON fa.seller_institution_id = i.id
      AND fa.status != 'out'
    WHERE i.district_id = ? AND i.type = 'market'
    GROUP BY i.id
    HAVING available_categories < 5
    ORDER BY available_categories, i.name
  `).all(districtId);

  res.json({ risk_summary, at_risk_markets });
});

// ── Alerts ────────────────────────────────────────────────

// GET /api/district/alerts
router.get("/alerts", (req, res) => {
  const districtId = getDistrictId(req.user.id);
  if (!districtId) return res.status(400).json({ error: "No district assigned" });

  const { status } = req.query;
  const validStatuses = ["active", "dismissed", "resolved"];

  let query = `
    SELECT oa.*, d.name AS district_name, u.full_name AS confirmed_by_name
    FROM outbreak_alerts oa
    JOIN districts d ON d.id = oa.district_id
    LEFT JOIN users u ON u.id = oa.confirmed_by
    WHERE oa.district_id = ?
  `;
  const params = [districtId];

  if (status && validStatuses.includes(status)) {
    query += " AND oa.status = ?";
    params.push(status);
  } else {
    query += " AND oa.status = 'active'";
  }

  query += " ORDER BY oa.triggered_at DESC";

  res.json(db.prepare(query).all(...params));
});

// POST /api/district/alerts  (create manual alert)
router.post("/alerts", (req, res) => {
  const districtId = getDistrictId(req.user.id);
  if (!districtId) return res.status(400).json({ error: "No district assigned" });

  const description   = String(req.body.description   || "").trim().slice(0, 1000);
  const alert_level   = String(req.body.alert_level   || "").trim();
  const affected_area = String(req.body.affected_area || "").trim().slice(0, 200) || null;

  if (!description) return res.status(400).json({ error: "description is required" });
  if (!["watch", "warning", "critical"].includes(alert_level)) {
    return res.status(400).json({ error: "alert_level must be watch, warning, or critical" });
  }

  const result = db.prepare(`
    INSERT INTO outbreak_alerts (district_id, alert_level, description, affected_area, confirmed_by, status)
    VALUES (?, ?, ?, ?, ?, 'active')
  `).run(districtId, alert_level, description.trim(), affected_area || null, req.user.id);

  const alert = db.prepare("SELECT * FROM outbreak_alerts WHERE id = ?").get(result.lastInsertRowid);
  res.json(alert);
});

// POST /api/district/alerts/:id/confirm
router.post("/alerts/:id/confirm", (req, res) => {
  const districtId = getDistrictId(req.user.id);
  const alertId    = Number(req.params.id);

  const alert = db.prepare(
    "SELECT * FROM outbreak_alerts WHERE id = ? AND district_id = ?"
  ).get(alertId, districtId);
  if (!alert) return res.status(404).json({ error: "Alert not found" });

  db.prepare(
    "UPDATE outbreak_alerts SET status = 'active', confirmed_by = ? WHERE id = ?"
  ).run(req.user.id, alertId);

  res.json(db.prepare("SELECT * FROM outbreak_alerts WHERE id = ?").get(alertId));
});

// POST /api/district/alerts/:id/dismiss
router.post("/alerts/:id/dismiss", (req, res) => {
  const districtId = getDistrictId(req.user.id);
  const alertId    = Number(req.params.id);

  const alert = db.prepare(
    "SELECT * FROM outbreak_alerts WHERE id = ? AND district_id = ?"
  ).get(alertId, districtId);
  if (!alert) return res.status(404).json({ error: "Alert not found" });

  db.prepare("UPDATE outbreak_alerts SET status = 'dismissed' WHERE id = ?").run(alertId);
  res.json({ success: true });
});

// POST /api/district/alerts/:id/resolve
router.post("/alerts/:id/resolve", (req, res) => {
  const districtId = getDistrictId(req.user.id);
  const alertId    = Number(req.params.id);

  const alert = db.prepare(
    "SELECT * FROM outbreak_alerts WHERE id = ? AND district_id = ?"
  ).get(alertId, districtId);
  if (!alert) return res.status(404).json({ error: "Alert not found" });

  db.prepare("UPDATE outbreak_alerts SET status = 'resolved' WHERE id = ?").run(alertId);
  res.json({ success: true });
});

// ── Institutions ──────────────────────────────────────────

// GET /api/district/institutions
router.get("/institutions", (req, res) => {
  const districtId = getDistrictId(req.user.id);
  if (!districtId) return res.status(400).json({ error: "No district assigned" });

  const { type } = req.query;
  const validTypes = ["clinic", "school", "market", "healer_practice"];

  let query = `
    SELECT i.*,
           vs.status AS verification_status, vs.submitted_at AS verification_submitted_at
    FROM institutions i
    LEFT JOIN (
      SELECT institution_id, status, submitted_at
      FROM verification_status
      WHERE id IN (SELECT MAX(id) FROM verification_status GROUP BY institution_id)
    ) vs ON vs.institution_id = i.id
    WHERE i.district_id = ?
  `;
  const params = [districtId];

  if (type && validTypes.includes(type)) {
    query += " AND i.type = ?";
    params.push(type);
  }

  query += " ORDER BY i.type, i.name LIMIT 100";
  res.json(db.prepare(query).all(...params));
});

// POST /api/district/institutions/:id/verify
router.post("/institutions/:id/verify", (req, res) => {
  const districtId = getDistrictId(req.user.id);
  const instId     = Number(req.params.id);

  const institution = db.prepare(
    "SELECT * FROM institutions WHERE id = ? AND district_id = ?"
  ).get(instId, districtId);
  if (!institution) return res.status(404).json({ error: "Institution not found" });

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

  res.json(db.prepare("SELECT * FROM institutions WHERE id = ?").get(instId));
});

// POST /api/district/institutions/:id/revoke
router.post("/institutions/:id/revoke", (req, res) => {
  const districtId = getDistrictId(req.user.id);
  const instId     = Number(req.params.id);

  const institution = db.prepare(
    "SELECT * FROM institutions WHERE id = ? AND district_id = ?"
  ).get(instId, districtId);
  if (!institution) return res.status(404).json({ error: "Institution not found" });

  db.prepare("UPDATE institutions SET verified = 0 WHERE id = ?").run(instId);
  res.json({ success: true });
});

// ── Reports ───────────────────────────────────────────────

// POST /api/district/reports/generate
router.post("/reports/generate", (req, res) => {
  const districtId = getDistrictId(req.user.id);
  if (!districtId) return res.status(400).json({ error: "No district assigned" });

  const { type, period } = req.body;
  if (!["weekly", "monthly"].includes(type)) {
    return res.status(400).json({ error: "type must be 'weekly' or 'monthly'" });
  }
  if (!period?.trim()) return res.status(400).json({ error: "period is required" });

  const [start, end] = getPeriodDates(type, period.trim());

  const sickRow = db.prepare(`
    SELECT COALESCE(SUM(sr.sick_count), 0)        AS total_sick,
           COUNT(DISTINCT sr.school_institution_id) AS schools_affected
    FROM sickness_reports sr
    JOIN institutions i ON i.id = sr.school_institution_id
    WHERE i.district_id = ? AND sr.report_date BETWEEN ? AND ?
  `).get(districtId, start, end);

  const topSchools = db.prepare(`
    SELECT i.name AS school_name, SUM(sr.sick_count) AS total_sick
    FROM sickness_reports sr
    JOIN institutions i ON i.id = sr.school_institution_id
    WHERE i.district_id = ? AND sr.report_date BETWEEN ? AND ?
    GROUP BY sr.school_institution_id
    ORDER BY total_sick DESC LIMIT 5
  `).all(districtId, start, end);

  const medByStatus = db.prepare(`
    SELECT m.status, COUNT(*) AS count
    FROM medicines m JOIN institutions i ON i.id = m.institution_id
    WHERE i.district_id = ? GROUP BY m.status
  `).all(districtId);

  const medShortages = db.prepare(`
    SELECT m.name, m.quantity, m.unit, m.status, i.name AS clinic_name
    FROM medicines m JOIN institutions i ON i.id = m.institution_id
    WHERE i.district_id = ? AND m.status IN ('out','low')
    ORDER BY m.status, m.name LIMIT 10
  `).all(districtId);

  const alertsByLevel = db.prepare(`
    SELECT alert_level, COUNT(*) AS count
    FROM outbreak_alerts
    WHERE district_id = ? AND triggered_at BETWEEN ? AND ?
    GROUP BY alert_level
  `).all(districtId, start + "T00:00:00", end + "T23:59:59");

  const activeAlerts = db.prepare(`
    SELECT description, alert_level, affected_area, triggered_at
    FROM outbreak_alerts
    WHERE district_id = ? AND status = 'active'
    ORDER BY triggered_at DESC LIMIT 5
  `).all(districtId);

  const symptomRows = db.prepare(`
    SELECT sl.symptoms FROM symptom_logs sl
    JOIN users u ON u.id = sl.user_id
    WHERE u.district_id = ? AND sl.recorded_at BETWEEN ? AND ?
  `).all(districtId, start + "T00:00:00", end + "T23:59:59");

  const symCounts = {};
  for (const row of symptomRows) {
    for (const s of safeJSON(row.symptoms)) {
      if (s) symCounts[s] = (symCounts[s] || 0) + 1;
    }
  }
  const topSymptoms = Object.entries(symCounts)
    .sort((a, b) => b[1] - a[1]).slice(0, 5)
    .map(([symptom, count]) => ({ symptom, count }));

  const nutritionByCategory = db.prepare(`
    SELECT fa.category, COUNT(*) AS items
    FROM food_availability fa JOIN institutions i ON i.id = fa.seller_institution_id
    WHERE i.district_id = ? AND fa.status != 'out'
    GROUP BY fa.category ORDER BY fa.category
  `).all(districtId);

  const marketsAtRisk = db.prepare(`
    SELECT i.name, COUNT(DISTINCT fa.category) AS categories
    FROM institutions i
    LEFT JOIN food_availability fa ON fa.seller_institution_id = i.id AND fa.status != 'out'
    WHERE i.district_id = ? AND i.type = 'market'
    GROUP BY i.id HAVING categories < 3
  `).all(districtId);

  const data = {
    period, type, start, end,
    sickness:  { total_sick: sickRow.total_sick, schools_affected: sickRow.schools_affected, top_schools: topSchools },
    medicines: { by_status: medByStatus, shortages: medShortages },
    alerts:    { by_level: alertsByLevel, active: activeAlerts },
    symptoms:  topSymptoms,
    nutrition: { by_category: nutritionByCategory, markets_at_risk: marketsAtRisk },
  };

  const result = db.prepare(`
    INSERT INTO district_reports (district_id, report_type, period, content, generated_by)
    VALUES (?, ?, ?, ?, ?)
  `).run(districtId, type, period.trim(), JSON.stringify(data), req.user.id);

  const saved = db.prepare("SELECT * FROM district_reports WHERE id = ?").get(result.lastInsertRowid);
  res.json({ ...saved, data });
});

// GET /api/district/reports
router.get("/reports", (req, res) => {
  const districtId = getDistrictId(req.user.id);
  if (!districtId) return res.status(400).json({ error: "No district assigned" });

  const rows = db.prepare(`
    SELECT * FROM district_reports
    WHERE district_id = ? ORDER BY generated_at DESC LIMIT 10
  `).all(districtId);

  res.json(rows.map(r => {
    try { return { ...r, data: JSON.parse(r.content) }; } catch { return { ...r, data: null }; }
  }));
});

// ── Broadcasts ────────────────────────────────────────────

const TARGET_WHERE = {
  all:       "u.district_id = ?",
  schools:   "u.district_id = ? AND u.role = 'school_coordinator'",
  clinics:   "u.district_id = ? AND u.role = 'clinic_admin'",
  community: "u.district_id = ? AND u.role = 'community_member'",
};

// POST /api/district/broadcast
router.post("/broadcast", (req, res) => {
  const districtId = getDistrictId(req.user.id);
  if (!districtId) return res.status(400).json({ error: "No district assigned" });

  const title   = String(req.body.title   || "").trim().slice(0, 200);
  const message = String(req.body.message || "").trim().slice(0, 1000);
  const type    = String(req.body.type    || "info").trim();
  const target  = String(req.body.target  || "all").trim();

  if (!title)   return res.status(400).json({ error: "title is required" });
  if (!message) return res.status(400).json({ error: "message is required" });
  if (!["info","warning","critical"].includes(type)) {
    return res.status(400).json({ error: "type must be info, warning, or critical" });
  }
  if (!TARGET_WHERE[target]) {
    return res.status(400).json({ error: "target must be all, schools, clinics, or community" });
  }

  const recipients = db.prepare(
    `SELECT id FROM users u WHERE ${TARGET_WHERE[target]} AND u.is_active = 1`
  ).all(districtId);

  const insertNotif = db.prepare(`
    INSERT INTO notifications (user_id, district_id, title, message, type, sent_by)
    VALUES (?, ?, ?, ?, ?, ?)
  `);

  const sendAll = db.transaction(() => {
    for (const u of recipients) {
      insertNotif.run(u.id, districtId, title.trim(), message.trim(), type, req.user.id);
    }
    // Master broadcast record (user_id = NULL) for sent history
    db.prepare(`
      INSERT INTO notifications
        (user_id, district_id, title, message, type, sent_by, recipient_count, target)
      VALUES (NULL, ?, ?, ?, ?, ?, ?, ?)
    `).run(districtId, title.trim(), message.trim(), type, req.user.id, recipients.length, target);
  });

  sendAll();
  res.json({ success: true, recipient_count: recipients.length });
});

// GET /api/district/notifications/sent
router.get("/notifications/sent", (req, res) => {
  const districtId = getDistrictId(req.user.id);
  if (!districtId) return res.status(400).json({ error: "No district assigned" });

  const rows = db.prepare(`
    SELECT id, title, message, type, target, recipient_count, created_at
    FROM notifications
    WHERE user_id IS NULL AND sent_by = ? AND district_id = ?
    ORDER BY created_at DESC LIMIT 20
  `).all(req.user.id, districtId);

  res.json(rows);
});

module.exports = router;
