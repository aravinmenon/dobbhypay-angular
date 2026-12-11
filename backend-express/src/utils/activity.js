const pool = require('../db');

async function logActivity({ userId = null, action, entityType = null, entityId = null, req = null }) {
  try {
    const ip = req ? (req.headers['x-forwarded-for'] || req.socket?.remoteAddress || '').toString().slice(0, 45) : null;
    const ua = req ? String(req.headers['user-agent'] || '').slice(0, 255) : null;
    await pool.query(
      `INSERT INTO activity_logs (user_id, action, entity_type, entity_id, ip_address, user_agent)
       VALUES (?, ?, ?, ?, ?, ?)`,
      [userId, action, entityType, entityId, ip, ua]
    );
  } catch {
    // Non-fatal: never block main request if audit log insert fails
  }
}

module.exports = { logActivity };
