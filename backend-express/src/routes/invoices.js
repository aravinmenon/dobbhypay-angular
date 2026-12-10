const express = require('express');
const pool = require('../db');
const { requireAuth } = require('../middleware/auth');

const router = express.Router();

async function getCompanyId(userId) {
  const [rows] = await pool.query('SELECT id FROM companies WHERE owner_id = ? LIMIT 1', [userId]);
  return rows[0]?.id || null;
}

// GET /api/invoices
router.get('/', requireAuth, async (req, res) => {
  try {
    const page = Math.max(1, Number(req.query.page || 1));
    const limit = Math.min(50, Number(req.query.limit || 20));
    const offset = (page - 1) * limit;
    const status = req.query.status || null;

    const companyId = await getCompanyId(req.user.id);
    let where = req.user.role === 'admin' || req.user.role === 'super_admin' ? '1=1' : 'i.company_id = ?';
    const params = req.user.role === 'admin' || req.user.role === 'super_admin' ? [] : [companyId];

    if (status) {
      where += ' AND i.status = ?';
      params.push(status);
    }

    const [[{ total }]] = await pool.query(`SELECT COUNT(*) AS total FROM invoices i WHERE ${where}`, params);
    const [invoices] = await pool.query(
      `SELECT i.*, c.name AS client_name, c.email AS client_email, co.name AS company_name
       FROM invoices i
       LEFT JOIN clients c ON c.id = i.client_id
       LEFT JOIN companies co ON co.id = i.company_id
       WHERE ${where}
       ORDER BY i.created_at DESC
       LIMIT ? OFFSET ?`,
      [...params, limit, offset]
    );

    return res.json({ invoices, total, page, pages: Math.ceil(total / limit) });
  } catch (err) {
    return res.status(500).json({ error: err.message });
  }
});

// GET /api/invoices/:id
router.get('/:id', async (req, res) => {
  try {
    const id = Number(req.params.id);
    const [rows] = await pool.query(
      `SELECT i.*,
              c.name AS client_name, c.email AS client_email, c.phone AS client_phone,
              c.address AS client_address, c.gst_number AS client_gstin,
              co.name AS company_name, co.email AS company_email,
              co.address AS company_address, co.gst_number AS company_gstin, co.logo AS company_logo
       FROM invoices i
       LEFT JOIN clients c ON c.id = i.client_id
       LEFT JOIN companies co ON co.id = i.company_id
       WHERE i.id = ? LIMIT 1`,
      [id]
    );
    if (!rows[0]) return res.status(404).json({ error: 'Invoice not found.' });

    const [items] = await pool.query('SELECT * FROM invoice_items WHERE invoice_id = ? ORDER BY id ASC', [id]);
    return res.json({ ...rows[0], items });
  } catch (err) {
    return res.status(500).json({ error: err.message });
  }
});

// POST /api/invoices
router.post('/', requireAuth, async (req, res) => {
  const { client_id, due_date, tax_rate = 18, notes = '', terms = '', items = [] } = req.body || {};
  if (!client_id || !Array.isArray(items) || items.length === 0) {
    return res.status(400).json({ error: 'client_id and at least one item are required.' });
  }

  const companyId = await getCompanyId(req.user.id);
  if (!companyId) return res.status(404).json({ error: 'Company profile not found.' });

  const subtotal = items.reduce((sum, it) => sum + Number(it.quantity || 1) * Number(it.unit_price || 0), 0);
  const taxAmount = Number(((subtotal * Number(tax_rate)) / 100).toFixed(2));
  const total = Number((subtotal + taxAmount).toFixed(2));
  const invNumber = `INV-${new Date().getFullYear()}-${Math.floor(10000 + Math.random() * 90000)}`;

  const conn = await pool.getConnection();
  try {
    await conn.beginTransaction();
    const [result] = await conn.query(
      `INSERT INTO invoices (company_id, client_id, invoice_number, subtotal, tax_amount, total, status, due_date, notes, terms)
       VALUES (?, ?, ?, ?, ?, ?, 'draft', ?, ?, ?)`,
      [companyId, client_id, invNumber, subtotal, taxAmount, total, due_date || null, notes, terms]
    );
    const invoiceId = result.insertId;

    for (const it of items) {
      await conn.query(
        'INSERT INTO invoice_items (invoice_id, description, quantity, unit_price) VALUES (?, ?, ?, ?)',
        [invoiceId, it.description || 'Service', Number(it.quantity || 1), Number(it.unit_price || 0)]
      );
    }

    await conn.commit();
    return res.status(201).json({ id: invoiceId, invoice_number: invNumber, total });
  } catch (err) {
    await conn.rollback();
    return res.status(500).json({ error: err.message });
  } finally {
    conn.release();
  }
});

// POST /api/invoices/:id/send
router.post('/:id/send', requireAuth, async (req, res) => {
  try {
    await pool.query("UPDATE invoices SET status = 'sent' WHERE id = ?", [Number(req.params.id)]);
    return res.json({ success: true, message: 'Invoice marked as sent.' });
  } catch (err) {
    return res.status(500).json({ error: err.message });
  }
});

// DELETE /api/invoices/:id
router.delete('/:id', requireAuth, async (req, res) => {
  try {
    await pool.query('DELETE FROM invoices WHERE id = ?', [Number(req.params.id)]);
    return res.json({ success: true });
  } catch (err) {
    return res.status(500).json({ error: err.message });
  }
});

module.exports = router;
