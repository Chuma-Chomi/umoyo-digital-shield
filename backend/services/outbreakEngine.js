const db   = require("../db/schema");
const fs   = require("fs");
const path = require("path");

const STATE_PATH = path.join(__dirname, "../db/engine-state.json");

function readState() {
  try { return JSON.parse(fs.readFileSync(STATE_PATH, "utf8")); } catch { return {}; }
}

function writeState(patch) {
  const state = { ...readState(), ...patch };
  fs.writeFileSync(STATE_PATH, JSON.stringify(state, null, 2));
  return state;
}

function runOutbreakDetection() {
  writeState({ running: true });
  const districts = db.prepare("SELECT id, name FROM districts").all();

  districts.forEach(district => {
    const thisWeek = db.prepare(`
      SELECT COALESCE(SUM(sick_count), 0) AS total
      FROM sickness_reports sr
      JOIN institutions i ON sr.school_institution_id = i.id
      WHERE i.district_id = ?
        AND sr.report_date >= date('now', '-7 days')
    `).get(district.id);

    const rolling = db.prepare(`
      SELECT COALESCE(AVG(weekly_total), 0) AS average FROM (
        SELECT strftime('%Y-%W', report_date) AS week, SUM(sick_count) AS weekly_total
        FROM sickness_reports sr
        JOIN institutions i ON sr.school_institution_id = i.id
        WHERE i.district_id = ?
          AND sr.report_date >= date('now', '-35 days')
          AND sr.report_date < date('now', '-7 days')
        GROUP BY week
      )
    `).get(district.id);

    const current = thisWeek.total;
    const average = rolling.average;

    if (average === 0 || current === 0) return;

    const increase = ((current - average) / average) * 100;

    let level = null;
    if (increase >= 100)      level = "critical";
    else if (increase >= 60)  level = "warning";
    else if (increase >= 40)  level = "watch";

    if (!level) return;

    const existing = db.prepare(`
      SELECT id FROM outbreak_alerts
      WHERE district_id = ? AND status = 'active'
        AND triggered_at >= date('now', '-2 days')
    `).get(district.id);

    if (existing) return;

    db.prepare(`
      INSERT INTO outbreak_alerts (district_id, alert_level, description, status)
      VALUES (?, ?, ?, 'active')
    `).run(
      district.id,
      level,
      `Auto-detected: ${district.name} shows ${Math.round(increase)}% increase in sick reports ` +
      `(${current} vs avg ${Math.round(average)}). Immediate review recommended.`
    );

    const officers = db.prepare(`
      SELECT id FROM users WHERE role = 'district_officer' AND district_id = ? AND is_active = 1
    `).all(district.id);

    const notifStmt = db.prepare(
      "INSERT INTO notifications (user_id, title, message, type) VALUES (?, ?, ?, ?)"
    );
    officers.forEach(o => notifStmt.run(
      o.id,
      `Outbreak Alert: ${district.name}`,
      `Sickness reports are ${Math.round(increase)}% above the 4-week average. Action required.`,
      "critical"
    ));

    console.log(
      `[OUTBREAK ENGINE] Alert created for ${district.name} — Level: ${level} — Increase: ${Math.round(increase)}%`
    );
  });

  writeState({ running: false, last_run: new Date().toISOString() });
}

// Run on startup, then every 6 hours
runOutbreakDetection();
setInterval(runOutbreakDetection, 6 * 60 * 60 * 1000);

module.exports = { runOutbreakDetection, readState };
