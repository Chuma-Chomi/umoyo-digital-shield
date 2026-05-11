const express = require("express");
const router = express.Router();
const db = require("../db/schema");
const { generateMealPlan } = require("../services/nutritionEngine");

// ── Helpers ────────────────────────────────────────────

function deriveCategory(foodName) {
  const n = (foodName || "").toLowerCase();
  if (["nshima", "maize meal", "cassava", "sweet potato"].includes(n)) return "grains";
  if (["kapenta", "chicken", "soya pieces", "beans", "eggs", "ground nuts"].includes(n)) return "protein";
  if (["rape leaves", "pumpkin leaves", "tomatoes", "onions"].includes(n)) return "vegetables";
  if (["milk"].includes(n)) return "dairy";
  return "other";
}

const ACTIONS = {
  mild:     "Rest at home, drink plenty of water, and monitor your symptoms. If they worsen, visit your nearest clinic.",
  moderate: "Visit your nearest clinic as soon as possible for proper diagnosis and treatment.",
  severe:   "Seek emergency medical help immediately. Go to the nearest clinic or hospital right away.",
};

// ── Routes ─────────────────────────────────────────────

// GET /api/community/foods
router.get("/foods", (req, res) => {
  const foods = db.prepare("SELECT * FROM nutrition_data ORDER BY food_name LIMIT 100").all();
  res.json(foods.map(f => ({ ...f, category: deriveCategory(f.food_name) })));
});

// POST /api/community/meal-plan
router.post("/meal-plan", (req, res) => {
  const { selected_foods } = req.body;
  if (!Array.isArray(selected_foods) || selected_foods.length === 0) {
    return res.status(400).json({ error: "selected_foods array is required" });
  }

  const plan = generateMealPlan(selected_foods);

  const result = db.prepare(`
    INSERT INTO meal_plans (user_id, breakfast, lunch, supper, snacks, nutritional_summary)
    VALUES (?, ?, ?, ?, ?, ?)
  `).run(
    req.user.id,
    JSON.stringify(plan.breakfast),
    JSON.stringify(plan.lunch),
    JSON.stringify(plan.supper),
    JSON.stringify(plan.snacks),
    JSON.stringify({ ...plan.totals, rating: plan.rating })
  );

  const saved = db.prepare("SELECT created_at FROM meal_plans WHERE id = ?").get(result.lastInsertRowid);
  res.json({ ...plan, id: result.lastInsertRowid, created_at: saved.created_at });
});

// GET /api/community/meal-plans
router.get("/meal-plans", (req, res) => {
  const rows = db.prepare(
    "SELECT * FROM meal_plans WHERE user_id = ? ORDER BY created_at DESC LIMIT 7"
  ).all(req.user.id);

  const plans = rows.map(p => ({
    ...p,
    breakfast: JSON.parse(p.breakfast || "[]"),
    lunch:     JSON.parse(p.lunch     || "[]"),
    supper:    JSON.parse(p.supper    || "[]"),
    snacks:    JSON.parse(p.snacks    || "[]"),
    nutritional_summary: JSON.parse(p.nutritional_summary || "{}"),
  }));

  res.json(plans);
});

// POST /api/community/symptoms
router.post("/symptoms", (req, res) => {
  const { symptoms, severity } = req.body;
  if (!symptoms || !severity) {
    return res.status(400).json({ error: "symptoms and severity are required" });
  }
  if (!["mild", "moderate", "severe"].includes(severity)) {
    return res.status(400).json({ error: "severity must be mild, moderate, or severe" });
  }

  const action = ACTIONS[severity] || ACTIONS.mild;

  db.prepare(
    "INSERT INTO symptom_logs (user_id, symptoms, severity, action_taken) VALUES (?, ?, ?, ?)"
  ).run(req.user.id, JSON.stringify(symptoms), severity, action);

  res.json({ severity, action, symptoms });
});

// GET /api/community/symptom-history
router.get("/symptom-history", (req, res) => {
  const rows = db.prepare(
    "SELECT * FROM symptom_logs WHERE user_id = ? ORDER BY recorded_at DESC LIMIT 10"
  ).all(req.user.id);

  res.json(rows.map(r => ({
    ...r,
    symptoms: JSON.parse(r.symptoms || "[]"),
  })));
});

// GET /api/community/clinics
router.get("/clinics", (req, res) => {
  const clinics = db.prepare(`
    SELECT i.id, i.name, i.address, i.contact_phone, i.verified,
           i.operating_hours, i.latitude, i.longitude,
           d.name AS district_name, p.name AS province_name
    FROM institutions i
    LEFT JOIN districts  d ON d.id = i.district_id
    LEFT JOIN provinces  p ON p.id = d.province_id
    WHERE i.type = 'clinic'
    ORDER BY i.verified DESC, i.name
    LIMIT 100
  `).all();
  res.json(clinics);
});

// POST /api/community/emergency-log
router.post("/emergency-log", (req, res) => {
  db.prepare(
    "INSERT INTO audit_logs (user_id, action, table_name) VALUES (?, ?, ?)"
  ).run(req.user.id, "emergency_help_pressed", "audit_logs");
  res.json({ logged: true });
});

// GET /api/community/family
router.get("/family", (req, res) => {
  const members = db.prepare(
    "SELECT * FROM family_members WHERE user_id = ? ORDER BY name"
  ).all(req.user.id);
  res.json(members);
});

// POST /api/community/family
router.post("/family", (req, res) => {
  const name         = String(req.body.name         || "").trim().slice(0, 100);
  const relationship = String(req.body.relationship || "").trim().slice(0, 50)  || null;
  const { age }      = req.body;
  const notes        = String(req.body.notes        || "").trim().slice(0, 500) || null;

  if (!name) return res.status(400).json({ error: "name is required" });
  const result = db.prepare(
    "INSERT INTO family_members (user_id, name, relationship, age, notes) VALUES (?, ?, ?, ?, ?)"
  ).run(
    req.user.id,
    name,
    relationship,
    age != null ? Number(age) : null,
    notes
  );
  const member = db.prepare("SELECT * FROM family_members WHERE id = ?").get(result.lastInsertRowid);
  res.json(member);
});

// GET /api/community/emergency-data  (fast, cached by frontend)
router.get("/emergency-data", (req, res) => {
  const u = db.prepare("SELECT district_id FROM users WHERE id = ?").get(req.user.id);
  const districtId = u?.district_id;

  let query = `
    SELECT i.id, i.name, i.address, i.contact_phone, i.verified,
           i.operating_hours, i.latitude, i.longitude,
           d.name AS district_name,
           (SELECT COUNT(*) FROM medicines m WHERE m.institution_id = i.id) AS medicine_count,
           (SELECT patient_count FROM waiting_lists w
            WHERE w.institution_id = i.id ORDER BY w.recorded_at DESC LIMIT 1) AS patient_count,
           (SELECT estimated_wait_minutes FROM waiting_lists w
            WHERE w.institution_id = i.id ORDER BY w.recorded_at DESC LIMIT 1) AS wait_minutes
    FROM institutions i
    LEFT JOIN districts d ON d.id = i.district_id
    WHERE i.type = 'clinic'
  `;
  const params = [];
  if (districtId) { query += " AND i.district_id = ?"; params.push(districtId); }
  query += " ORDER BY i.verified DESC, i.name LIMIT 5";

  res.json({ clinics: db.prepare(query).all(...params) });
});

// DELETE /api/community/family/:id
router.delete("/family/:id", (req, res) => {
  const result = db.prepare(
    "DELETE FROM family_members WHERE id = ? AND user_id = ?"
  ).run(Number(req.params.id), req.user.id);
  if (result.changes === 0) return res.status(404).json({ error: "Not found" });
  res.json({ success: true });
});

module.exports = router;
