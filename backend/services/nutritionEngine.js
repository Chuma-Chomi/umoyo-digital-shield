const db = require("../db/schema");

const ALL_CATEGORIES = ["vegetables", "protein", "grains", "fruits", "dairy", "other"];

function foodType(f) {
  const n = (f.food_name || "").toLowerCase();
  if (f.protein >= 8) return "protein";
  if (["nshima", "maize", "cassava", "sweet potato", "bread", "rice"].some(k => n.includes(k))) return "grains";
  if (["banana", "mango", "orange", "papaya", "guava", "apple"].some(k => n.includes(k))) return "fruits";
  if (["milk", "yogurt", "cheese"].some(k => n.includes(k))) return "dairy";
  if (["rape", "pumpkin", "tomato", "onion", "cabbage", "spinach", "leaf", "leaves"].some(k => n.includes(k))) return "vegetables";
  if ((f.carbs || 0) >= 20) return "grains";
  return "other";
}

function sum(arr, field) {
  return Math.round(arr.reduce((s, f) => s + (f[field] || 0), 0) * 10) / 10;
}

function generateMealPlan(selectedFoods) {
  if (!selectedFoods || selectedFoods.length === 0) {
    return {
      breakfast: [], lunch: [], supper: [], snacks: [],
      totals: { calories: 0, protein: 0, carbs: 0, fats: 0 },
      rating: "No Data",
    };
  }

  const placeholders = selectedFoods.map(() => "?").join(",");
  const foods = db.prepare(
    `SELECT * FROM nutrition_data WHERE food_name IN (${placeholders})`
  ).all(...selectedFoods);

  const typed = foods.map(f => ({ ...f, _type: foodType(f) }));

  const proteins   = typed.filter(f => f._type === "protein");
  const grains     = typed.filter(f => f._type === "grains");
  const fruits     = typed.filter(f => f._type === "fruits");
  const dairy      = typed.filter(f => f._type === "dairy");
  const vegetables = typed.filter(f => f._type === "vegetables");
  const other      = typed.filter(f => f._type === "other");

  const breakfast = [], lunch = [], supper = [], snacks = [];

  // Carbs: first grain → breakfast, second → lunch, rest → lunch
  if (grains.length > 0) breakfast.push(grains[0]);
  grains.slice(1).forEach(f => lunch.push(f));

  // Fruits/dairy (light foods) → breakfast slot 2 + snacks
  const light = [...fruits, ...dairy];
  if (light.length > 0) breakfast.push(light[0]);
  snacks.push(...light.slice(1, 3));

  // Proteins → split evenly between lunch and supper
  const halfP = Math.ceil(proteins.length / 2);
  lunch.push(...proteins.slice(0, halfP));
  supper.push(...proteins.slice(halfP));

  // Vegetables → first to lunch, rest to supper
  if (vegetables.length > 0) lunch.push(vegetables[0]);
  supper.push(...vegetables.slice(1));

  // Other → supper
  supper.push(...other);

  // Fill empty slots from unassigned foods
  const assigned = new Set([...breakfast, ...lunch, ...supper, ...snacks].map(f => f.id));
  const leftover = typed.filter(f => !assigned.has(f.id));
  if (breakfast.length === 0 && leftover.length > 0) breakfast.push(leftover.shift());
  if (lunch.length === 0 && leftover.length > 0)     lunch.push(leftover.shift());
  if (supper.length === 0 && leftover.length > 0)    supper.push(leftover.shift());
  lunch.push(...leftover);

  const all = [...breakfast, ...lunch, ...supper, ...snacks];
  const totals = {
    calories: sum(all, "calories"),
    protein:  sum(all, "protein"),
    carbs:    sum(all, "carbs"),
    fats:     sum(all, "fats"),
  };

  let rating = "Balanced";
  if (totals.calories > 2500)   rating = "High Calorie";
  else if (totals.protein < 30) rating = "Low Protein";
  else if (totals.carbs < 100)  rating = "Low Carbs";

  return {
    breakfast: breakfast.map(f => f.food_name),
    lunch:     lunch.map(f => f.food_name),
    supper:    supper.map(f => f.food_name),
    snacks:    snacks.map(f => f.food_name),
    breakfast_cal: sum(breakfast, "calories"),
    lunch_cal:     sum(lunch, "calories"),
    supper_cal:    sum(supper, "calories"),
    snacks_cal:    sum(snacks, "calories"),
    totals,
    rating,
  };
}

function detectNutritionRisk(districtId) {
  const rows = db.prepare(`
    SELECT DISTINCT fa.category
    FROM food_availability fa
    JOIN institutions i ON i.id = fa.seller_institution_id
    WHERE i.district_id = ? AND i.type = 'market'
      AND fa.status = 'in_stock' AND fa.category IS NOT NULL
  `).all(districtId);

  const available = rows.map(r => r.category);
  const missing   = ALL_CATEGORIES.filter(c => !available.includes(c));

  let risk = "low";
  if (available.length < 3)       risk = "high";
  else if (available.length <= 4) risk = "medium";

  return { risk, available_categories: available, missing_categories: missing };
}

module.exports = { generateMealPlan, detectNutritionRisk };
