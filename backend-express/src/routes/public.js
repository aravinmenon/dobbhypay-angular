const express = require('express');
const pool = require('../db');
const { requireAuth } = require('../middleware/auth');

const router = express.Router();

function getAutoReply(msg) {
  const m = String(msg || '').toLowerCase().trim();
  const rules = [
    {
      kw: ['hello', 'hi', 'hey', 'good morning', 'good afternoon', 'good evening', 'howdy', 'hola'],
      reply: "Hi there! Great to hear from you. I'm the DobbyPay Support Bot. Ask me anything about invoices, UPI payments, pricing, or your account!",
      handoff: false,
    },
    {
      kw: ['price', 'pricing', 'cost', 'plan', 'plans', 'subscription'],
      reply: 'Plans: Starter ($19/mo), Growth ($49/mo), Enterprise ($129/mo). Switch to Annual billing to save 20%!',
      handoff: false,
    },
    {
      kw: ['upi', 'qr', 'gpay', 'phonepe', 'paytm', 'transfer'],
      reply: 'Use DobbyPay UPI (/upi-pay) to link bank accounts, set a UPI PIN, and transfer money instantly or pay via QR (/upi-checkout). Include an invoice number in the note to auto-mark it Paid!',
      handoff: false,
    },
    {
      kw: ['invoice', 'invoices', 'bill', 'billing', 'gst', 'pdf', 'csv'],
      reply: 'Create and manage multi-currency GST invoices from your Dashboard (/dashboard), export to CSV, send reminders, or print/save any invoice as PDF.',
      handoff: false,
    },
    {
      kw: ['offer', 'coupon', 'discount', 'promo', 'launch50'],
      reply: 'Use promo code LAUNCH50 for 50% OFF! Validate it anytime in the Offers section.',
      handoff: false,
    },
    {
      kw: ['human', 'agent', 'support', 'contact', 'help', 'complaint', 'refund'],
      reply: 'I can connect you with our human support team right away. Click "Talk to Human" below or visit /contact — we respond within 24 hours.',
      handoff: true,
    },
  ];
  for (const r of rules) {
    if (r.kw.some((k) => m.includes(k))) return { reply: r.reply, handoff: r.handoff };
  }
  return {
    reply: 'I can help with invoices, UPI payments, CSV exports, pricing plans, and promo codes (LAUNCH50). Need a human agent? Click "Talk to Human" below.',
    handoff: false,
  };
}

// POST /api/contact
router.post('/contact', async (req, res) => {
  const { name, email, phone = '', subject = 'General Inquiry', message } = req.body || {};
  if (!name || !email || !message) {
    return res.status(400).json({ success: false, message: 'Name, email, and message are required.' });
  }
  try {
    await pool.query(
      'INSERT INTO contact_messages (name, email, phone, subject, message) VALUES (?, ?, ?, ?, ?)',
      [name, email, phone, subject, message]
    );
  } catch {
    // Allow graceful response even if table is missing or MySQL is offline in dev
  }
  return res.json({
    success: true,
    message: 'Thank you for reaching out to DobbyPay! Our support team will respond within 24 hours.',
  });
});

// POST /api/quotes
router.post('/quotes', async (req, res) => {
  const { name, email, phone = '', service_type = 'Web & Mobile Development', budget = '', currency = 'INR', details = '' } = req.body || {};
  if (!name || !email) {
    return res.status(400).json({ success: false, message: 'Name and email are required.' });
  }
  try {
    await pool.query(
      'INSERT INTO project_quotes (name, email, phone, service_type, budget, currency, details) VALUES (?, ?, ?, ?, ?, ?, ?)',
      [name, email, phone, service_type, budget, currency, details]
    );
  } catch {
    // Allow graceful response even if table is missing or MySQL is offline in dev
  }
  return res.json({
    success: true,
    message: 'Thank you! Your project quote request has been received. Our team will contact you shortly.',
  });
});

// GET /api/activity (Authenticated audit log)
router.get('/activity', requireAuth, async (req, res) => {
  try {
    const admin = req.user.role === 'admin' || req.user.role === 'super_admin';
    const [rows] = admin
      ? await pool.query('SELECT id, user_id, action, entity_type, entity_id, ip_address, created_at FROM activity_logs ORDER BY id DESC LIMIT 50')
      : await pool.query(
          'SELECT id, user_id, action, entity_type, entity_id, ip_address, created_at FROM activity_logs WHERE user_id = ? ORDER BY id DESC LIMIT 50',
          [req.user.id]
        );
    return res.json({ success: true, logs: rows });
  } catch {
    return res.json({ success: true, logs: [] });
  }
});

// POST /api/chat (with persistent session history)
router.post('/chat', async (req, res) => {
  const { action = 'send_message', message = '', session_id = 'default' } = req.body || {};
  const cleanSession = String(session_id || 'default').slice(0, 64);
  const greeting = 'Hi there! I am the DobbyPay Support Bot. How can I help you today?';

  if (action === 'get_status') {
    return res.json({ success: true, enabled: true, greeting });
  }
  if (action === 'load_history') {
    try {
      const [rows] = await pool.query(
        'SELECT id, sender, message, created_at FROM chat_messages WHERE session_id = ? ORDER BY id ASC LIMIT 50',
        [cleanSession]
      );
      if (rows.length > 0) {
        return res.json({ success: true, messages: rows });
      }
    } catch {
      // Fallback to default greeting
    }
    return res.json({ success: true, messages: [{ sender: 'bot', message: greeting }] });
  }
  if (action === 'send_message') {
    const cleanMsg = String(message).trim();
    if (!cleanMsg) {
      return res.status(400).json({ success: false, error: 'Message cannot be empty.' });
    }
    const { reply, handoff } = getAutoReply(cleanMsg);
    try {
      await pool.query('INSERT INTO chat_messages (session_id, sender, message) VALUES (?, ?, ?), (?, ?, ?)', [
        cleanSession,
        'customer',
        cleanMsg,
        cleanSession,
        'bot',
        reply,
      ]);
    } catch {
      // Non-fatal if chat_messages table isn't created
    }
    return res.json({ success: true, reply, handoff, bot_enabled: true });
  }
  return res.status(400).json({ success: false, error: 'Invalid chat action.' });
});

module.exports = router;
