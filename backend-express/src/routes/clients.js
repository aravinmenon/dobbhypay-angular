const express = require('express');
const pool = require('../db');
const { requireAuth } = require('../middleware/auth');
const { logActivity } = require('../utils/activity');

const router = express.Router();

async function getCompanyId(userId) {
  const [rows] = await pool.query('SELECT id FROM companies WHERE owner_id = ? LIMIT 1', [userId]);
  return rows[0]?.id || null;
}

function csvEscape(val) {
  const s = String(val ?? '');
  if (/[",\r\n]/.test(s)) return `"${s.replace(/"/g, '""')}"`;
  return s;
}

// GET /api/clients/export/csv
router.get('/export/csv', requireAuth, async (req, res) => {
  try {
    const companyId = await getCompanyId(req.user.id);
    const [rows] = companyId
      ? await pool.query('SELECT name, email, phone, city, country, gst_number FROM clients WHERE company_id = ? ORDER BY name', [companyId])
      : [[]];
    const header = 'Name,Email,Phone,City,Country,GSTIN';
    const lines = rows.map((r) => [r.name, r.email, r.phone || '', r.city || '', r.country || '', r.gst_number || ''].map(csvEscape).join(','));
    res.setHeader('Content-Type', 'text/csv; charset=utf-8');
    res.setHeader('Content-Disposition', 'attachment; filename="dobbypay-clients.csv"');
    return res.send([header, ...lines].join('\n'));
  } catch (err) {
    return res.status(500).json({ error: err.message });
  }
});

// GET /api/clients
router.get('/', requireAuth, async (req, res) => {
  try {
    const companyId = await getCompanyId(req.user.id);
    if (!companyId) return res.json([]);
    const q = String(req.query.q || '').trim();
    if (q) {
      const [rows] = await pool.query(
        'SELECT * FROM clients WHERE company_id = ? AND (name LIKE ? OR email LIKE ? OR phone LIKE ?) ORDER BY name',
        [companyId, `%${q}%`, `%${q}%`, `%${q}%`]
      );
      return res.json(rows);
    }
    const [rows] = await pool.query('SELECT * FROM clients WHERE company_id = ? ORDER BY name', [companyId]);
    return res.json(rows);
  } catch (err) {
    return res.status(500).json({ error: err.message });
  }
});

// POST /api/clients
router.post('/', requireAuth, async (req, res) => {
  const { name, email, phone, address, city, country = 'India', gst_number, notes } = req.body || {};
  if (!name || !email) return res.status(400).json({ error: 'Name and email are required.' });

  try {
    const companyId = await getCompanyId(req.user.id);
    if (!companyId) return res.status(404).json({ error: 'Company not found.' });

    const [result] = await pool.query(
      `INSERT INTO clients (company_id, name, email, phone, address, city, country, gst_number, notes)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [companyId, name, email, phone || null, address || null, city || null, country, gst_number || null, notes || null]
    );
    await logActivity({ userId: req.user.id, action: `client.create:${name}`, entityType: 'client', entityId: result.insertId, req });
    return res.status(201).json({ id: result.insertId });
  } catch (err) {
    return res.status(500).json({ error: err.message });
  }
});

// DELETE /api/clients/:id
router.delete('/:id', requireAuth, async (req, res) => {
  try {
    const id = Number(req.params.id);
    const companyId = await getCompanyId(req.user.id);
    const [result] = await pool.query('DELETE FROM clients WHERE id = ? AND company_id = ?', [id, companyId]);
    if (result.affectedRows === 0) return res.status(404).json({ error: 'Client not found.' });

    await logActivity({ userId: req.user.id, action: 'client.delete', entityType: 'client', entityId: id, req });
    return res.json({ success: true });
  } catch (err) {
    return res.status(500).json({ error: err.message });
  }
});

module.exports = router;
