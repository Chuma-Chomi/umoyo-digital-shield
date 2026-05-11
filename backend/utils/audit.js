const db = require("../db/schema");

function logAudit(userId, action, tableName, recordId, oldValue, newValue) {
  db.prepare(`
    INSERT INTO audit_logs (user_id, action, table_name, record_id, old_value, new_value)
    VALUES (?, ?, ?, ?, ?, ?)
  `).run(
    userId      ?? null,
    action,
    tableName   ?? null,
    recordId    ?? null,
    oldValue  != null ? JSON.stringify(oldValue)  : null,
    newValue  != null ? JSON.stringify(newValue)  : null,
  );
}

module.exports = { logAudit };
