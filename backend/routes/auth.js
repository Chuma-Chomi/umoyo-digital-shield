const express = require("express");
const router = express.Router();
const bcrypt = require("bcryptjs");
const jwt = require("jsonwebtoken");
const db = require("../db/schema");
const { logAudit } = require("../utils/audit");

const PHONE_RE = /^[0-9+]{7,15}$/;

// REGISTER
router.post("/register", (req, res) => {
  const rawName  = String(req.body.full_name  || "").trim().slice(0, 100);
  const rawPhone = String(req.body.phone      || "").trim();
  const password = String(req.body.password   || "");
  const role     = String(req.body.role       || "").trim();
  const area     = String(req.body.area       || "").trim().slice(0, 200);
  const { province_id, district_id } = req.body;

  if (!rawName || !rawPhone || !password || !role) {
    return res.status(400).json({ error: "full_name, phone, password, role are required" });
  }
  if (!PHONE_RE.test(rawPhone)) {
    return res.status(400).json({ error: "Phone must contain only digits and + (7-15 characters)" });
  }
  if (password.length < 8) {
    return res.status(400).json({ error: "Password must be at least 8 characters" });
  }

  const existing = db.prepare("SELECT id FROM users WHERE phone = ?").get(rawPhone);
  if (existing) return res.status(409).json({ error: "Phone number already registered" });

  const hash = bcrypt.hashSync(password, 10);
  const result = db.prepare(`
    INSERT INTO users (full_name, phone, password_hash, role, province_id, district_id, area)
    VALUES (?, ?, ?, ?, ?, ?, ?)`,
  ).run(rawName, rawPhone, hash, role, province_id || null, district_id || null, area || null);

  const user = db.prepare(
    "SELECT id, full_name, phone, role, province_id, district_id, area FROM users WHERE id = ?"
  ).get(result.lastInsertRowid);

  const token = jwt.sign(
    { id: user.id, role: user.role, name: user.full_name },
    process.env.JWT_SECRET,
    { expiresIn: "24h" }
  );
  res.status(201).json({ token, user });
});

// LOGIN
router.post("/login", (req, res) => {
  const rawPhone = String(req.body.phone    || "").trim();
  const password = String(req.body.password || "");

  if (!rawPhone || !password) {
    return res.status(400).json({ error: "Phone and password required" });
  }
  if (!PHONE_RE.test(rawPhone)) {
    return res.status(400).json({ error: "Invalid phone format" });
  }

  const user = db.prepare("SELECT * FROM users WHERE phone = ?").get(rawPhone);
  if (!user) return res.status(401).json({ error: "Invalid phone or password" });
  if (!user.is_active) return res.status(403).json({ error: "Account deactivated. Contact administrator." });

  const valid = bcrypt.compareSync(password, user.password_hash);
  if (!valid) return res.status(401).json({ error: "Invalid phone or password" });

  db.prepare("UPDATE users SET last_login = datetime('now') WHERE id = ?").run(user.id);
  logAudit(user.id, "login", "users", user.id, null, null);

  const token = jwt.sign(
    { id: user.id, role: user.role, name: user.full_name },
    process.env.JWT_SECRET,
    { expiresIn: "24h" }
  );
  const { password_hash, ...safeUser } = user;
  res.json({ token, user: safeUser });
});

// GET CURRENT USER (verify token)
router.get("/me", require("../middleware/auth").authenticate, (req, res) => {
  const user = db.prepare(
    "SELECT id, full_name, phone, role, province_id, district_id, area, created_at FROM users WHERE id = ?"
  ).get(req.user.id);
  res.json(user);
});

module.exports = router;
