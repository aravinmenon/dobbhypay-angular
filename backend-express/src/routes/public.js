const express = require('express');
const pool = require('../db');

const router = express.Router();

function getAutoReply(msg) {
  const m = String(msg || '').toLowerCase().trim();
  const rules = [
    {
      kw: ['hello', 'hi', 'hey', 'good morning', 'good afternoon', 'good evening', 'howdy', 'hola'],
      reply: "Hi there! Great to hear from you. I'm the DobbyPay Support Bot. Ask me anything about invoices, UPI payments, pricing, or your account!",
    },
    {
      kw: ['price', 'pricing', 'cost', 'plan', 'plans', 'subscription'],
      reply: 'Plans: Starter ($19/mo), Growth ($49/mo), Enterprise ($129/mo). Switch to Annual billing to save 20%!',
    },
    {
      kw: ['upi', 'qr', 'gpay', 'phonepe', 'paytm', 'transfer'],
      reply: 'Use DobbyPay UPI (/upi-pay) to link bank accounts, set a UPI PIN, and transfer money instantly or pay via QR (/upi-checkout).',
    },
    {
      kw: ['invoice', 'invoices', 'bill', 'billing', 'gst'],
      reply: 'Create and manage GST-compliant invoices from your Dashboard (/dashboard) or preview a sample invoice at /invoice/1.',
    },
    {
      kw: ['offer', 'coupon', 'discount', 'promo', 'launch50'],
      reply: 'Use promo code LAUNCH50 for 50% OFF! Validate it anytime in the Offers section.',
    },
    {
      kw: ['human', 'agent', 'support', 'contact'],
      reply: 'Reach our support team via Contact Us (/contact) or email support@dobbhypay.com.',
    },
  ];
  for (const r of rules) {
    if (r.kw.some((k) => m.includes(k))) return r.reply;
  }
  return 'I can help with invoices, UPI payments, pricing plans, promo codes (LAUNCH50), and account setup. What would you like to know?';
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
    // Allow graceful response even if MySQL is offline in dev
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
    // Allow graceful response even if MySQL is offline in dev
  }
  return res.json({
    success: true,
    message: 'Thank you! Your project quote request has been received. Our team will contact you shortly.',
  });
});

// POST /api/chat
router.post('/chat', async (req, res) => {
  const { action = 'send_message', message = '' } = req.body || {};
  const greeting = 'Hi there! I am the DobbyPay Support Bot. How can I help you today?';

  if (action === 'get_status') {
    return res.json({ success: true, enabled: true, greeting });
  }
  if (action === 'load_history') {
    return res.json({ success: true, messages: [{ sender: 'bot', message: greeting }] });
  }
  if (action === 'send_message') {
    if (!String(message).trim()) {
      return res.status(400).json({ success: false, error: 'Message cannot be empty.' });
    }
    const reply = getAutoReply(message);
    return res.json({ success: true, reply, bot_enabled: true });
  }
  return res.status(400).json({ success: false, error: 'Invalid chat action.' });
});

module.exports = router;
