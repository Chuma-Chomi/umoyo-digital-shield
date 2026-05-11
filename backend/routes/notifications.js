const express = require("express");
const router  = express.Router();
const db      = require("../db/schema");

// GET /api/notifications — last 20 notifications for logged-in user
router.get("/", (req, res) => {
  const rows = db.prepare(
    "SELECT * FROM notifications WHERE user_id = ? ORDER BY created_at DESC LIMIT 20"
  ).all(req.user.id);
  res.json(rows);
});

// GET /api/notifications/count — count of unread notifications
router.get("/count", (req, res) => {
  const row = db.prepare(
    "SELECT COUNT(*) AS count FROM notifications WHERE user_id = ? AND is_read = 0"
  ).get(req.user.id);
  res.json({ count: row.count });
});

// POST /api/notifications/read-all — mark all unread as read (must be before /:id/read)
router.post("/read-all", (req, res) => {
  db.prepare(
    "UPDATE notifications SET is_read = 1 WHERE user_id = ? AND is_read = 0"
  ).run(req.user.id);
  res.json({ success: true });
});

// POST /api/notifications/:id/read — mark one notification as read
router.post("/:id/read", (req, res) => {
  db.prepare(
    "UPDATE notifications SET is_read = 1 WHERE id = ? AND user_id = ?"
  ).run(req.params.id, req.user.id);
  res.json({ success: true });
});

module.exports = router;
