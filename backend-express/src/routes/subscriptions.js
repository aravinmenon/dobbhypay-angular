const express = require('express');
const pool = require('../db');
const { requireAuth } = require('../middleware/auth');
const { logActivity } = require('../utils/activity');

const router = express.Router();

const PLANS = [
  { slug: 'starter', name: 'Starter', monthly: 999, yearly: 9590, features: '50 invoices/mo, UPI & QR Checkout' },
  { slug: 'growth', name: 'Growth', monthly: 2499, yearly: 23990, features: 'Unlimited invoices, GST Split, Recurring & Reminders' },
  { slug: 'enterprise', name: 'Enterprise', monthly: 6999, yearly: 67190, features: 'Custom API, Webhooks, Multi-Admin RBAC & SLA' },
];

// GET /api/subscriptions
router.get('/', requireAuth, async (req, res) => {
  try {
    const [rows] = await pool.query(
      'SELECT * FROM subscriptions WHERE user_id = ? ORDER BY id DESC',
      [req.user.id]
    );
    return res.json({ success: true, plans: PLANS, subscriptions: rows });
  } catch (err) {
    return res.status(500).json({ error: err.message });
  }
});

// POST /api/subscriptions (Subscribe / Upgrade)
router.post('/', requireAuth, async (req, res) => {
  const { plan_slug = 'growth', billing_cycle = 'monthly', payment_method = 'upi_autopay' } = req.body || {};
  const plan = PLANS.find((p) => p.slug === plan_slug);
  if (!plan) return res.status(400).json({ error: 'Invalid plan selected.' });

  const cycle = billing_cycle === 'yearly' ? 'yearly' : 'monthly';
  const method = ['upi_autopay', 'paypal', 'card'].includes(payment_method) ? payment_method : 'upi_autopay';
  const amount = cycle === 'yearly' ? plan.yearly : plan.monthly;

  const next = new Date();
  if (cycle === 'yearly') next.setFullYear(next.getFullYear() + 1);
  else next.setMonth(next.getMonth() + 1);
  const nextDate = next.toISOString().slice(0, 10);

  try {
    // Cancel any previous active subscription for this user
    await pool.query("UPDATE subscriptions SET status = 'cancelled' WHERE user_id = ? AND status = 'active'", [req.user.id]);

    const [result] = await pool.query(
      `INSERT INTO subscriptions (user_id, plan_slug, plan_name, billing_cycle, amount, currency, payment_method, status, next_billing_date)
       VALUES (?, ?, ?, ?, ?, 'INR', ?, 'active', ?)`,
      [req.user.id, plan.slug, plan.name, cycle, amount, method, nextDate]
    );
    await logActivity({
      userId: req.user.id,
      action: `subscription.create:${plan.slug}:${cycle}`,
      entityType: 'subscription',
      entityId: result.insertId,
      req,
    });
    return res.status(201).json({
      success: true,
      id: result.insertId,
      message: `Subscribed to ${plan.name} (${cycle}) via ${method.toUpperCase()}.`,
    });
  } catch (err) {
    return res.status(500).json({ error: err.message });
  }
});

// PATCH /api/subscriptions/:id (Cancel or Retry / Reactivate)
router.patch('/:id', requireAuth, async (req, res) => {
  const id = Number(req.params.id);
  const status = String(req.body?.status || '').toLowerCase();
  if (!['active', 'cancelled', 'past_due'].includes(status)) {
    return res.status(400).json({ error: 'Invalid subscription status.' });
  }
  try {
    const [result] = await pool.query(
      'UPDATE subscriptions SET status = ? WHERE id = ? AND user_id = ?',
      [status, id, req.user.id]
    );
    if (result.affectedRows === 0) return res.status(404).json({ error: 'Subscription not found.' });
    await logActivity({ userId: req.user.id, action: `subscription.status:${status}`, entityType: 'subscription', entityId: id, req });
    return res.json({ success: true, message: `Subscription #${id} marked ${status}.` });
  } catch (err) {
    return res.status(500).json({ error: err.message });
  }
});

module.exports = router;
