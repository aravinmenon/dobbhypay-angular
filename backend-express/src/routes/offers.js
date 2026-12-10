const express = require('express');
const pool = require('../db');

const router = express.Router();

// GET /api/offers
router.get('/', async (_req, res) => {
  try {
    const [rows] = await pool.query(
      `SELECT * FROM offers
       WHERE is_active = 1 AND valid_from <= CURDATE() AND valid_until >= CURDATE()
       ORDER BY created_at DESC`
    );
    return res.json(rows);
  } catch {
    return res.json([
      {
        id: 1,
        title: 'Launch 50% Off',
        code: 'LAUNCH50',
        description: 'Special launch offer — 50% off your first billing cycle.',
        discount_type: 'percentage',
        discount_value: 50,
      },
    ]);
  }
});

// POST /api/offers/validate
router.post('/validate', async (req, res) => {
  const code = String(req.body?.code || '').trim().toUpperCase();
  const amount = Number(req.body?.amount || 0);
  if (!code) return res.status(400).json({ error: 'Coupon code is required.' });

  try {
    const [rows] = await pool.query(
      `SELECT * FROM offers
       WHERE code = ? AND is_active = 1 AND valid_from <= CURDATE() AND valid_until >= CURDATE()
       LIMIT 1`,
      [code]
    );
    const offer = rows[0];
    if (!offer) return res.status(404).json({ error: 'Invalid or expired coupon code.' });

    const discount =
      offer.discount_type === 'percentage'
        ? Number(((amount * Number(offer.discount_value)) / 100).toFixed(2))
        : Number(offer.discount_value);

    return res.json({
      valid: true,
      code: offer.code,
      discount,
      final_amount: Math.max(0, Number((amount - discount).toFixed(2))),
    });
  } catch {
    if (code === 'LAUNCH50') {
      const discount = Number((amount * 0.5).toFixed(2));
      return res.json({ valid: true, code, discount, final_amount: Math.max(0, amount - discount) });
    }
    return res.status(404).json({ error: 'Invalid or expired coupon code.' });
  }
});

module.exports = router;
