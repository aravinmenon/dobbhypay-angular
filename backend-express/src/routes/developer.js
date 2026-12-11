const express = require('express');
const crypto = require('crypto');
const pool = require('../db');
const { requireAuth } = require('../middleware/auth');
const { logActivity } = require('../utils/activity');

const router = express.Router();

// GET /api/developer/keys
router.get('/keys', requireAuth, async (req, res) => {
  try {
    const [keys] = await pool.query(
      'SELECT id, name, key_prefix, created_at FROM api_keys WHERE user_id = ? ORDER BY id DESC',
      [req.user.id]
    );
    return res.json({ success: true, keys });
  } catch (err) {
    return res.status(500).json({ error: err.message });
  }
});

// POST /api/developer/keys (Generate new API key, shown once)
router.post('/keys', requireAuth, async (req, res) => {
  const name = String(req.body?.name || 'Production Key').trim().slice(0, 100);
  const rawKey = `dp_live_${crypto.randomBytes(24).toString('hex')}`;
  const prefix = rawKey.slice(0, 14) + '...';
  const keyHash = crypto.createHash('sha256').update(rawKey).digest('hex');

  try {
    const [result] = await pool.query(
      'INSERT INTO api_keys (user_id, name, key_prefix, key_hash) VALUES (?, ?, ?, ?)',
      [req.user.id, name, prefix, keyHash]
    );
    await logActivity({ userId: req.user.id, action: `developer.key.create:${name}`, entityType: 'api_key', entityId: result.insertId, req });
    return res.status(201).json({
      success: true,
      id: result.insertId,
      name,
      api_key: rawKey,
      message: 'API key generated. Copy it now — it will not be shown again.',
    });
  } catch (err) {
    return res.status(500).json({ error: err.message });
  }
});

// DELETE /api/developer/keys/:id
router.delete('/keys/:id', requireAuth, async (req, res) => {
  const id = Number(req.params.id);
  try {
    const [result] = await pool.query('DELETE FROM api_keys WHERE id = ? AND user_id = ?', [id, req.user.id]);
    if (result.affectedRows === 0) return res.status(404).json({ error: 'API key not found.' });
    await logActivity({ userId: req.user.id, action: 'developer.key.revoke', entityType: 'api_key', entityId: id, req });
    return res.json({ success: true, message: 'API key revoked.' });
  } catch (err) {
    return res.status(500).json({ error: err.message });
  }
});

// GET /api/developer/webhooks
router.get('/webhooks', requireAuth, async (req, res) => {
  try {
    const [webhooks] = await pool.query(
      'SELECT id, url, events, is_active, created_at FROM webhooks WHERE user_id = ? ORDER BY id DESC',
      [req.user.id]
    );
    return res.json({ success: true, webhooks });
  } catch (err) {
    return res.status(500).json({ error: err.message });
  }
});

// POST /api/developer/webhooks
router.post('/webhooks', requireAuth, async (req, res) => {
  const url = String(req.body?.url || '').trim();
  const events = String(req.body?.events || 'invoice.paid,subscription.renewed').trim();
  if (!/^https?:\/\/.+/.test(url)) {
    return res.status(400).json({ error: 'A valid http(s) webhook URL is required.' });
  }
  const secret = `whsec_${crypto.randomBytes(20).toString('hex')}`;
  try {
    const [result] = await pool.query(
      'INSERT INTO webhooks (user_id, url, events, secret) VALUES (?, ?, ?, ?)',
      [req.user.id, url, events, secret]
    );
    await logActivity({ userId: req.user.id, action: 'developer.webhook.create', entityType: 'webhook', entityId: result.insertId, req });
    return res.status(201).json({
      success: true,
      id: result.insertId,
      secret,
      message: 'Webhook registered! Save the signing secret to verify X-DobbyPay-Signature headers.',
    });
  } catch (err) {
    return res.status(500).json({ error: err.message });
  }
});

// POST /api/developer/webhooks/:id/test (Send HMAC-SHA256 signed test event)
router.post('/webhooks/:id/test', requireAuth, async (req, res) => {
  const id = Number(req.params.id);
  try {
    const [rows] = await pool.query('SELECT * FROM webhooks WHERE id = ? AND user_id = ? LIMIT 1', [id, req.user.id]);
    const wh = rows[0];
    if (!wh) return res.status(404).json({ error: 'Webhook not found.' });

    const payload = JSON.stringify({
      event: 'webhook.test',
      timestamp: new Date().toISOString(),
      data: { service: 'DobbyPay', webhook_id: wh.id },
    });
    const signature = crypto.createHmac('sha256', wh.secret).update(payload).digest('hex');

    let delivered = false;
    let statusCode = 0;
    try {
      const resp = await fetch(wh.url, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'X-DobbyPay-Signature': `sha256=${signature}`,
        },
        body: payload,
      });
      statusCode = resp.status;
      delivered = resp.ok;
    } catch {
      delivered = false;
    }

    return res.json({
      success: true,
      delivered,
      status_code: statusCode,
      signature: `sha256=${signature}`,
      message: delivered ? `Test webhook delivered (HTTP ${statusCode}).` : 'Test event signed (endpoint unreachable or returned error).',
    });
  } catch (err) {
    return res.status(500).json({ error: err.message });
  }
});

// DELETE /api/developer/webhooks/:id
router.delete('/webhooks/:id', requireAuth, async (req, res) => {
  const id = Number(req.params.id);
  try {
    const [result] = await pool.query('DELETE FROM webhooks WHERE id = ? AND user_id = ?', [id, req.user.id]);
    if (result.affectedRows === 0) return res.status(404).json({ error: 'Webhook not found.' });
    return res.json({ success: true, message: 'Webhook deleted.' });
  } catch (err) {
    return res.status(500).json({ error: err.message });
  }
});

module.exports = router;
