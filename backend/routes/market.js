const express  = require("express");
const router   = express.Router();
const db       = require("../db/schema");
const { authenticate, authorize } = require("../middleware/auth");

router.use(authenticate, authorize("market_vendor"));

// ── Helpers ──────────────────────────────────────────────

function getInstitution(userId) {
  return db.prepare("SELECT * FROM institutions WHERE user_id = ?").get(userId);
}

// ── Food listings ─────────────────────────────────────────

// GET /api/market/foods
router.get("/foods", (req, res) => {
  const inst = getInstitution(req.user.id);
  if (!inst) return res.status(404).json({ error: "Institution not found" });

  const foods = db.prepare(
    "SELECT * FROM food_availability WHERE seller_institution_id = ? ORDER BY food_name LIMIT 100"
  ).all(inst.id);
  res.json(foods);
});

// POST /api/market/foods
router.post("/foods", (req, res) => {
  const inst = getInstitution(req.user.id);
  if (!inst) return res.status(404).json({ error: "Institution not found" });

  const food_name  = String(req.body.food_name || "").trim().slice(0, 200);
  const category   = String(req.body.category  || "").trim().slice(0, 100) || null;
  const { price, is_seasonal } = req.body;
  const unit       = String(req.body.unit   || "").trim().slice(0, 50)  || null;
  const status     = String(req.body.status || "in_stock").trim();

  if (!food_name) return res.status(400).json({ error: "food_name is required" });

  const result = db.prepare(`
    INSERT INTO food_availability
      (seller_institution_id, food_name, category, price, unit, status, is_seasonal)
    VALUES (?, ?, ?, ?, ?, ?, ?)
  `).run(
    inst.id,
    food_name,
    category,
    price != null ? Number(price) : null,
    unit,
    status,
    is_seasonal ? 1 : 0
  );

  const food = db.prepare("SELECT * FROM food_availability WHERE id = ?").get(result.lastInsertRowid);
  res.json(food);
});

// PUT /api/market/foods/:id
router.put("/foods/:id", (req, res) => {
  const inst = getInstitution(req.user.id);
  if (!inst) return res.status(404).json({ error: "Institution not found" });

  const existing = db.prepare(
    "SELECT * FROM food_availability WHERE id = ? AND seller_institution_id = ?"
  ).get(Number(req.params.id), inst.id);
  if (!existing) return res.status(404).json({ error: "Food listing not found" });

  const { food_name, category, price, unit, status, is_seasonal } = req.body;

  db.prepare(`
    UPDATE food_availability
    SET food_name=?, category=?, price=?, unit=?, status=?, is_seasonal=?,
        updated_at=CURRENT_TIMESTAMP
    WHERE id=?
  `).run(
    food_name?.trim()  || existing.food_name,
    category           ?? existing.category,
    price     != null  ? Number(price) : existing.price,
    unit               ?? existing.unit,
    status             || existing.status,
    is_seasonal != null ? (is_seasonal ? 1 : 0) : existing.is_seasonal,
    existing.id
  );

  const updated = db.prepare("SELECT * FROM food_availability WHERE id = ?").get(existing.id);
  res.json(updated);
});

// DELETE /api/market/foods/:id
router.delete("/foods/:id", (req, res) => {
  const inst = getInstitution(req.user.id);
  if (!inst) return res.status(404).json({ error: "Institution not found" });

  const result = db.prepare(
    "DELETE FROM food_availability WHERE id = ? AND seller_institution_id = ?"
  ).run(Number(req.params.id), inst.id);

  if (result.changes === 0) return res.status(404).json({ error: "Food listing not found" });
  res.json({ success: true });
});

// POST /api/market/foods/:id/status
router.post("/foods/:id/status", (req, res) => {
  const inst = getInstitution(req.user.id);
  if (!inst) return res.status(404).json({ error: "Institution not found" });

  const { status } = req.body;
  const valid = ["in_stock", "low", "out"];
  if (!valid.includes(status)) return res.status(400).json({ error: "Invalid status" });

  const result = db.prepare(
    "UPDATE food_availability SET status=?, updated_at=CURRENT_TIMESTAMP WHERE id=? AND seller_institution_id=?"
  ).run(status, Number(req.params.id), inst.id);

  if (result.changes === 0) return res.status(404).json({ error: "Food listing not found" });
  res.json({ success: true, status });
});

// ── Analytics ─────────────────────────────────────────────

// GET /api/market/analytics
router.get("/analytics", (req, res) => {
  const inst = getInstitution(req.user.id);
  if (!inst) return res.status(404).json({ error: "Institution not found" });

  const foods = db.prepare(
    "SELECT * FROM food_availability WHERE seller_institution_id = ?"
  ).all(inst.id);

  const total    = foods.length;
  const inStock  = foods.filter(f => f.status === "in_stock").length;
  const low      = foods.filter(f => f.status === "low").length;
  const out      = foods.filter(f => f.status === "out").length;

  const byCategory = db.prepare(`
    SELECT category, COUNT(*) AS count
    FROM food_availability
    WHERE seller_institution_id = ? AND category IS NOT NULL
    GROUP BY category
    ORDER BY count DESC
    LIMIT 5
  `).all(inst.id);

  // Cross-reference our food names with meal plans in the district
  const mostRequested = db.prepare(`
    SELECT fa.food_name,
           COUNT(DISTINCT mp.id) AS demand
    FROM food_availability fa
    JOIN institutions i ON i.id = fa.seller_institution_id
    JOIN users u ON u.district_id = i.district_id
    JOIN meal_plans mp ON mp.user_id = u.id
      AND (
        mp.breakfast LIKE '%' || fa.food_name || '%' OR
        mp.lunch     LIKE '%' || fa.food_name || '%' OR
        mp.supper    LIKE '%' || fa.food_name || '%' OR
        mp.snacks    LIKE '%' || fa.food_name || '%'
      )
    WHERE fa.seller_institution_id = ?
    GROUP BY fa.food_name
    ORDER BY demand DESC
    LIMIT 5
  `).all(inst.id);

  res.json({ total, in_stock: inStock, low, out, by_category: byCategory, most_requested: mostRequested });
});

// GET /api/market/community-needs
router.get("/community-needs", (req, res) => {
  const inst = getInstitution(req.user.id);
  if (!inst) return res.status(404).json({ error: "Institution not found" });

  // Aggregate all food names from district users' meal plans
  const districtUsers = db.prepare(
    "SELECT id FROM users WHERE district_id = ?"
  ).all(inst.district_id).map(u => u.id);

  if (districtUsers.length === 0) return res.json([]);

  const placeholders = districtUsers.map(() => "?").join(",");
  const plans = db.prepare(`
    SELECT breakfast, lunch, supper, snacks FROM meal_plans
    WHERE user_id IN (${placeholders})
  `).all(...districtUsers);

  const counts = {};
  for (const p of plans) {
    for (const field of [p.breakfast, p.lunch, p.supper, p.snacks]) {
      if (!field) continue;
      for (const item of field.split(",")) {
        const name = item.trim();
        if (name) counts[name] = (counts[name] || 0) + 1;
      }
    }
  }

  // My food names for cross-checking
  const myFoods = new Set(
    db.prepare("SELECT food_name FROM food_availability WHERE seller_institution_id = ?")
      .all(inst.id).map(f => f.food_name.toLowerCase())
  );

  const ranked = Object.entries(counts)
    .map(([food_name, demand]) => ({
      food_name,
      demand,
      i_sell: myFoods.has(food_name.toLowerCase()),
    }))
    .sort((a, b) => b.demand - a.demand)
    .slice(0, 10);

  res.json(ranked);
});

// ── Vendor profile ────────────────────────────────────────

// GET /api/market/profile
router.get("/profile", (req, res) => {
  const inst = getInstitution(req.user.id);
  if (!inst) return res.status(404).json({ error: "Institution not found" });

  const district = db.prepare(
    "SELECT d.name AS district_name, p.name AS province_name FROM districts d JOIN provinces p ON p.id = d.province_id WHERE d.id = ?"
  ).get(inst.district_id);

  res.json({ ...inst, ...district });
});

// PUT /api/market/profile
router.put("/profile", (req, res) => {
  const inst = getInstitution(req.user.id);
  if (!inst) return res.status(404).json({ error: "Institution not found" });

  const { operating_hours, contact_phone, address } = req.body;

  db.prepare(`
    UPDATE institutions
    SET operating_hours=?, contact_phone=?, address=?
    WHERE id=?
  `).run(
    operating_hours ?? inst.operating_hours,
    contact_phone   ?? inst.contact_phone,
    address         ?? inst.address,
    inst.id
  );

  const updated = db.prepare("SELECT * FROM institutions WHERE id = ?").get(inst.id);
  const district = db.prepare(
    "SELECT d.name AS district_name, p.name AS province_name FROM districts d JOIN provinces p ON p.id = d.province_id WHERE d.id = ?"
  ).get(updated.district_id);

  res.json({ ...updated, ...district });
});

module.exports = router;
