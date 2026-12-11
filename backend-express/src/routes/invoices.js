const express = require('express');
const pool = require('../db');
const { requireAuth } = require('../middleware/auth');
const { logActivity } = require('../utils/activity');
const { sendMail } = require('../utils/mailer');

const router = express.Router();

const ALLOWED_STATUSES = new Set(['draft', 'sent', 'paid', 'overdue', 'cancelled', 'refunded']);

function isAdmin(user) {
  return user && (user.role === 'admin' || user.role === 'super_admin');
}

async function getCompanyId(userId) {
  const [rows] = await pool.query('SELECT id FROM companies WHERE owner_id = ? LIMIT 1', [userId]);
  return rows[0]?.id || null;
}

function csvEscape(val) {
  const s = String(val ?? '');
  if (/[",\r\n]/.test(s)) return `"${s.replace(/"/g, '""')}"`;
  return s;
}

// GET /api/invoices/stats
router.get('/stats', requireAuth, async (req, res) => {
  try {
    const companyId = await getCompanyId(req.user.id);
    const admin = isAdmin(req.user);
    if (!admin && !companyId) {
      return res.json({ total_invoices: 0, paid_revenue: 0, pending_amount: 0, overdue_count: 0, monthly: [] });
    }

    const where = admin ? '1=1' : 'company_id = ?';
    const params = admin ? [] : [companyId];

    const [[summary]] = await pool.query(
      `SELECT
         COUNT(*) AS total_invoices,
         COALESCE(SUM(CASE WHEN status = 'paid' THEN total ELSE 0 END), 0) AS paid_revenue,
         COALESCE(SUM(CASE WHEN status IN ('draft','sent','overdue') THEN total ELSE 0 END), 0) AS pending_amount,
         COALESCE(SUM(CASE WHEN status = 'overdue' OR (status IN ('draft','sent') AND due_date IS NOT NULL AND due_date < CURDATE()) THEN 1 ELSE 0 END), 0) AS overdue_count
       FROM invoices
       WHERE ${where}`,
      params
    );

    const [monthly] = await pool.query(
      `SELECT
         DATE_FORMAT(created_at, '%Y-%m') AS month,
         COALESCE(SUM(CASE WHEN status = 'paid' THEN total ELSE 0 END), 0) AS paid,
         COALESCE(SUM(CASE WHEN status != 'paid' THEN total ELSE 0 END), 0) AS pending,
         COUNT(*) AS count
       FROM invoices
       WHERE ${where} AND created_at >= DATE_SUB(CURDATE(), INTERVAL 6 MONTH)
       GROUP BY DATE_FORMAT(created_at, '%Y-%m')
       ORDER BY month ASC`,
      params
    );

    return res.json({
      total_invoices: Number(summary?.total_invoices || 0),
      paid_revenue: Number(summary?.paid_revenue || 0),
      pending_amount: Number(summary?.pending_amount || 0),
      overdue_count: Number(summary?.overdue_count || 0),
      monthly: monthly.map((m) => ({
        month: m.month,
        paid: Number(m.paid || 0),
        pending: Number(m.pending || 0),
        count: Number(m.count || 0),
      })),
    });
  } catch (err) {
    return res.status(500).json({ error: err.message });
  }
});

// GET /api/invoices/export/csv
router.get('/export/csv', requireAuth, async (req, res) => {
  try {
    const companyId = await getCompanyId(req.user.id);
    const admin = isAdmin(req.user);
    if (!admin && !companyId) {
      res.setHeader('Content-Type', 'text/csv; charset=utf-8');
      res.setHeader('Content-Disposition', 'attachment; filename="dobbypay-invoices.csv"');
      return res.send('Invoice Number,Client,Email,Currency,Subtotal,Tax,Total,Status,Due Date,Created At\n');
    }

    const where = admin ? '1=1' : 'i.company_id = ?';
    const params = admin ? [] : [companyId];
    const [rows] = await pool.query(
      `SELECT i.invoice_number, c.name AS client_name, c.email AS client_email,
              i.currency, i.subtotal, i.tax_amount, i.total, i.status, i.due_date, i.created_at
       FROM invoices i
       LEFT JOIN clients c ON c.id = i.client_id
       WHERE ${where}
       ORDER BY i.created_at DESC`,
      params
    );

    const header = 'Invoice Number,Client,Email,Currency,Subtotal,Tax,Total,Status,Due Date,Created At';
    const lines = rows.map((r) =>
      [
        r.invoice_number,
        r.client_name,
        r.client_email,
        r.currency || 'INR',
        r.subtotal,
        r.tax_amount,
        r.total,
        r.status,
        r.due_date || '',
        r.created_at || '',
      ]
        .map(csvEscape)
        .join(',')
    );

    res.setHeader('Content-Type', 'text/csv; charset=utf-8');
    res.setHeader('Content-Disposition', 'attachment; filename="dobbypay-invoices.csv"');
    return res.send([header, ...lines].join('\n'));
  } catch (err) {
    return res.status(500).json({ error: err.message });
  }
});

// GET /api/invoices
router.get('/', requireAuth, async (req, res) => {
  try {
    const page = Math.max(1, Number(req.query.page || 1));
    const limit = Math.min(100, Number(req.query.limit || 25));
    const offset = (page - 1) * limit;
    const status = String(req.query.status || '').trim();
    const q = String(req.query.q || '').trim();
    const from = String(req.query.from || '').trim();
    const to = String(req.query.to || '').trim();

    const companyId = await getCompanyId(req.user.id);
    const admin = isAdmin(req.user);
    if (!admin && !companyId) {
      return res.json({ invoices: [], total: 0, page, pages: 0 });
    }

    let where = admin ? '1=1' : 'i.company_id = ?';
    const params = admin ? [] : [companyId];

    if (status && ALLOWED_STATUSES.has(status)) {
      where += ' AND i.status = ?';
      params.push(status);
    }
    if (q) {
      where += ' AND (i.invoice_number LIKE ? OR c.name LIKE ? OR c.email LIKE ?)';
      params.push(`%${q}%`, `%${q}%`, `%${q}%`);
    }
    if (from) {
      where += ' AND DATE(i.created_at) >= ?';
      params.push(from);
    }
    if (to) {
      where += ' AND DATE(i.created_at) <= ?';
      params.push(to);
    }

    const [[{ total }]] = await pool.query(
      `SELECT COUNT(*) AS total FROM invoices i LEFT JOIN clients c ON c.id = i.client_id WHERE ${where}`,
      params
    );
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

// GET /api/invoices/:id (Authenticated + Ownership check)
router.get('/:id', requireAuth, async (req, res) => {
  try {
    const id = Number(req.params.id);
    const companyId = await getCompanyId(req.user.id);
    const admin = isAdmin(req.user);

    const where = admin ? 'i.id = ?' : 'i.id = ? AND i.company_id = ?';
    const params = admin ? [id] : [id, companyId];

    const [rows] = await pool.query(
      `SELECT i.*,
              c.name AS client_name, c.email AS client_email, c.phone AS client_phone,
              c.address AS client_address, c.gst_number AS client_gstin,
              co.name AS company_name, co.email AS company_email,
              co.address AS company_address, co.gst_number AS company_gstin, co.logo AS company_logo
       FROM invoices i
       LEFT JOIN clients c ON c.id = i.client_id
       LEFT JOIN companies co ON co.id = i.company_id
       WHERE ${where} LIMIT 1`,
      params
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
  const {
    client_id,
    due_date,
    tax_rate = 18,
    currency = 'INR',
    doc_type = 'invoice',
    recurrence = 'none',
    notes = '',
    terms = '',
    items = [],
  } = req.body || {};
  if (!client_id || !Array.isArray(items) || items.length === 0) {
    return res.status(400).json({ error: 'client_id and at least one item are required.' });
  }

  const companyId = await getCompanyId(req.user.id);
  if (!companyId) return res.status(404).json({ error: 'Company profile not found.' });

  // Verify client belongs to the user's company
  const [clientRows] = await pool.query('SELECT id FROM clients WHERE id = ? AND company_id = ? LIMIT 1', [
    Number(client_id),
    companyId,
  ]);
  if (!clientRows[0]) {
    return res.status(403).json({ error: 'Selected client does not belong to your company.' });
  }

  const cleanDocType = doc_type === 'quote' ? 'quote' : 'invoice';
  const allowedRec = new Set(['none', 'monthly', 'quarterly', 'yearly']);
  const cleanRecurrence = allowedRec.has(String(recurrence)) ? String(recurrence) : 'none';
  const prefix = cleanDocType === 'quote' ? 'QUO' : 'INV';

  const subtotal = items.reduce((sum, it) => sum + Number(it.quantity || 1) * Number(it.unit_price || 0), 0);
  const taxAmount = Number(((subtotal * Number(tax_rate)) / 100).toFixed(2));
  const total = Number((subtotal + taxAmount).toFixed(2));
  const invNumber = `${prefix}-${new Date().getFullYear()}-${Math.floor(10000 + Math.random() * 90000)}`;
  const cleanCurrency = String(currency || 'INR').toUpperCase().slice(0, 3);
  const today = new Date().toISOString().slice(0, 10);

  const conn = await pool.getConnection();
  try {
    await conn.beginTransaction();
    const [result] = await conn.query(
      `INSERT INTO invoices (company_id, client_id, invoice_number, doc_type, recurrence, issue_date, due_date, subtotal, tax_amount, total, currency, status, notes, terms)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'draft', ?, ?)`,
      [companyId, Number(client_id), invNumber, cleanDocType, cleanRecurrence, today, due_date || today, subtotal, taxAmount, total, cleanCurrency, notes, terms]
    );
    const invoiceId = result.insertId;

    for (const it of items) {
      const qty = Number(it.quantity || 1);
      const price = Number(it.unit_price || 0);
      await conn.query(
        'INSERT INTO invoice_items (invoice_id, description, quantity, unit_price, tax_rate, total) VALUES (?, ?, ?, ?, ?, ?)',
        [invoiceId, it.description || 'Service', qty, price, Number(tax_rate), Number((qty * price).toFixed(2))]
      );
    }

    await conn.commit();
    await logActivity({ userId: req.user.id, action: `${cleanDocType}.create:${invNumber}`, entityType: 'invoice', entityId: invoiceId, req });
    return res.status(201).json({
      id: invoiceId,
      invoice_number: invNumber,
      doc_type: cleanDocType,
      recurrence: cleanRecurrence,
      total,
      currency: cleanCurrency,
    });
  } catch (err) {
    await conn.rollback();
    return res.status(500).json({ error: err.message });
  } finally {
    conn.release();
  }
});

// PATCH /api/invoices/:id/status
router.patch('/:id/status', requireAuth, async (req, res) => {
  const id = Number(req.params.id);
  const status = String(req.body?.status || '').toLowerCase().trim();
  if (!ALLOWED_STATUSES.has(status)) {
    return res.status(400).json({ error: 'Invalid status value.' });
  }

  try {
    const companyId = await getCompanyId(req.user.id);
    const admin = isAdmin(req.user);
    const where = admin ? 'id = ?' : 'id = ? AND company_id = ?';
    const params = admin ? [id] : [id, companyId];

    const paidClause = status === 'paid' ? ', paid_at = NOW()' : '';
    const [result] = await pool.query(`UPDATE invoices SET status = ?${paidClause} WHERE ${where}`, [status, ...params]);
    if (result.affectedRows === 0) return res.status(404).json({ error: 'Invoice not found.' });

    await logActivity({ userId: req.user.id, action: `invoice.status:${status}`, entityType: 'invoice', entityId: id, req });
    return res.json({ success: true, status });
  } catch (err) {
    return res.status(500).json({ error: err.message });
  }
});

// POST /api/invoices/:id/send
router.post('/:id/send', requireAuth, async (req, res) => {
  try {
    const id = Number(req.params.id);
    const companyId = await getCompanyId(req.user.id);
    const admin = isAdmin(req.user);
    const where = admin ? 'i.id = ?' : 'i.id = ? AND i.company_id = ?';
    const params = admin ? [id] : [id, companyId];

    const [rows] = await pool.query(
      `SELECT i.id, i.invoice_number, i.total, i.currency, i.due_date, c.email AS client_email, c.name AS client_name
       FROM invoices i LEFT JOIN clients c ON c.id = i.client_id
       WHERE ${where} LIMIT 1`,
      params
    );
    if (!rows[0]) return res.status(404).json({ error: 'Invoice not found.' });

    await pool.query("UPDATE invoices SET status = 'sent' WHERE id = ?", [id]);
    await logActivity({ userId: req.user.id, action: `invoice.send:${rows[0].invoice_number}`, entityType: 'invoice', entityId: id, req });

    const payPath = `/upi-checkout?amount=${encodeURIComponent(rows[0].total)}&note=${encodeURIComponent(rows[0].invoice_number)}`;
    const origin = `${req.protocol}://${req.get('host')}`;
    const fullPayUrl = `${origin}${payPath}`;

    let emailResult = { sent: false };
    if (rows[0].client_email) {
      emailResult = await sendMail({
        to: rows[0].client_email,
        subject: `Invoice ${rows[0].invoice_number} from DobbyPay`,
        text: `Hi ${rows[0].client_name || 'Client'},\n\nYou have a new invoice ${rows[0].invoice_number} for ${rows[0].currency || 'INR'} ${rows[0].total} (due ${rows[0].due_date || 'soon'}).\nPay online: ${fullPayUrl}\n\n— DobbyPay`,
      });
    }

    return res.json({
      success: true,
      email_sent: emailResult.sent,
      message: emailResult.sent
        ? `Invoice ${rows[0].invoice_number} emailed to ${rows[0].client_email}.`
        : `Invoice ${rows[0].invoice_number} marked as sent${rows[0].client_email ? ` (${rows[0].client_email})` : ''}.`,
      pay_link: payPath,
    });
  } catch (err) {
    return res.status(500).json({ error: err.message });
  }
});

// POST /api/invoices/:id/remind
router.post('/:id/remind', requireAuth, async (req, res) => {
  try {
    const id = Number(req.params.id);
    const companyId = await getCompanyId(req.user.id);
    const admin = isAdmin(req.user);
    const where = admin ? 'i.id = ?' : 'i.id = ? AND i.company_id = ?';
    const params = admin ? [id] : [id, companyId];

    const [rows] = await pool.query(
      `SELECT i.id, i.invoice_number, i.total, i.currency, i.due_date, c.email AS client_email, c.name AS client_name
       FROM invoices i LEFT JOIN clients c ON c.id = i.client_id
       WHERE ${where} LIMIT 1`,
      params
    );
    if (!rows[0]) return res.status(404).json({ error: 'Invoice not found.' });

    await logActivity({ userId: req.user.id, action: `invoice.remind:${rows[0].invoice_number}`, entityType: 'invoice', entityId: id, req });

    const payPath = `/upi-checkout?amount=${encodeURIComponent(rows[0].total)}&note=${encodeURIComponent(rows[0].invoice_number)}`;
    const origin = `${req.protocol}://${req.get('host')}`;
    let emailResult = { sent: false };
    if (rows[0].client_email) {
      emailResult = await sendMail({
        to: rows[0].client_email,
        subject: `Payment Reminder: Invoice ${rows[0].invoice_number}`,
        text: `Hi ${rows[0].client_name || 'Client'},\n\nFriendly reminder that invoice ${rows[0].invoice_number} for ${rows[0].currency || 'INR'} ${rows[0].total} is due on ${rows[0].due_date || 'soon'}.\nPay online: ${origin}${payPath}\n\n— DobbyPay`,
      });
    }

    return res.json({
      success: true,
      email_sent: emailResult.sent,
      message: emailResult.sent
        ? `Payment reminder emailed to ${rows[0].client_email} for ${rows[0].invoice_number}.`
        : `Payment reminder logged for ${rows[0].invoice_number}${rows[0].client_email ? ` (${rows[0].client_email})` : ''}.`,
    });
  } catch (err) {
    return res.status(500).json({ error: err.message });
  }
});

// POST /api/invoices/:id/convert-to-invoice (Quote -> Invoice)
router.post('/:id/convert-to-invoice', requireAuth, async (req, res) => {
  try {
    const id = Number(req.params.id);
    const companyId = await getCompanyId(req.user.id);
    const admin = isAdmin(req.user);
    const where = admin ? 'id = ?' : 'id = ? AND company_id = ?';
    const params = admin ? [id] : [id, companyId];

    const [rows] = await pool.query(`SELECT id, invoice_number, doc_type FROM invoices WHERE ${where} LIMIT 1`, params);
    if (!rows[0]) return res.status(404).json({ error: 'Quote not found.' });

    const newNumber = `INV-${new Date().getFullYear()}-${Math.floor(10000 + Math.random() * 90000)}`;
    await pool.query(
      "UPDATE invoices SET doc_type = 'invoice', invoice_number = ?, status = 'draft' WHERE id = ?",
      [newNumber, id]
    );
    await logActivity({ userId: req.user.id, action: `quote.convert:${newNumber}`, entityType: 'invoice', entityId: id, req });
    return res.json({ success: true, invoice_number: newNumber, message: `Converted to invoice ${newNumber}.` });
  } catch (err) {
    return res.status(500).json({ error: err.message });
  }
});

// POST /api/invoices/:id/generate-recurring (Clone next recurring invoice)
router.post('/:id/generate-recurring', requireAuth, async (req, res) => {
  const conn = await pool.getConnection();
  try {
    const id = Number(req.params.id);
    const companyId = await getCompanyId(req.user.id);
    const admin = isAdmin(req.user);
    const where = admin ? 'id = ?' : 'id = ? AND company_id = ?';
    const params = admin ? [id] : [id, companyId];

    const [rows] = await conn.query(`SELECT * FROM invoices WHERE ${where} LIMIT 1`, params);
    const src = rows[0];
    if (!src) return res.status(404).json({ error: 'Invoice not found.' });

    const baseDate = src.due_date ? new Date(src.due_date) : new Date();
    if (src.recurrence === 'quarterly') baseDate.setMonth(baseDate.getMonth() + 3);
    else if (src.recurrence === 'yearly') baseDate.setFullYear(baseDate.getFullYear() + 1);
    else baseDate.setMonth(baseDate.getMonth() + 1);

    const nextDue = baseDate.toISOString().slice(0, 10);
    const today = new Date().toISOString().slice(0, 10);
    const newNumber = `INV-${new Date().getFullYear()}-${Math.floor(10000 + Math.random() * 90000)}`;

    await conn.beginTransaction();
    const [resInsert] = await conn.query(
      `INSERT INTO invoices (company_id, client_id, invoice_number, doc_type, recurrence, issue_date, due_date, subtotal, tax_amount, total, currency, status, notes, terms)
       VALUES (?, ?, ?, 'invoice', ?, ?, ?, ?, ?, ?, ?, 'draft', ?, ?)`,
      [src.company_id, src.client_id, newNumber, src.recurrence || 'monthly', today, nextDue, src.subtotal, src.tax_amount, src.total, src.currency || 'INR', src.notes || '', src.terms || '']
    );
    const newId = resInsert.insertId;

    const [items] = await conn.query('SELECT * FROM invoice_items WHERE invoice_id = ?', [id]);
    for (const it of items) {
      await conn.query(
        'INSERT INTO invoice_items (invoice_id, description, quantity, unit_price, tax_rate, total) VALUES (?, ?, ?, ?, ?, ?)',
        [newId, it.description, it.quantity, it.unit_price, it.tax_rate, it.total]
      );
    }

    await conn.commit();
    await logActivity({ userId: req.user.id, action: `invoice.recurring:${newNumber}`, entityType: 'invoice', entityId: newId, req });
    return res.status(201).json({ success: true, id: newId, invoice_number: newNumber, due_date: nextDue, message: `Generated recurring invoice ${newNumber} (due ${nextDue}).` });
  } catch (err) {
    await conn.rollback();
    return res.status(500).json({ error: err.message });
  } finally {
    conn.release();
  }
});

// DELETE /api/invoices/:id
router.delete('/:id', requireAuth, async (req, res) => {
  try {
    const id = Number(req.params.id);
    const companyId = await getCompanyId(req.user.id);
    const admin = isAdmin(req.user);
    const where = admin ? 'id = ?' : 'id = ? AND company_id = ?';
    const params = admin ? [id] : [id, companyId];

    const [result] = await pool.query(`DELETE FROM invoices WHERE ${where}`, params);
    if (result.affectedRows === 0) return res.status(404).json({ error: 'Invoice not found.' });

    await logActivity({ userId: req.user.id, action: 'invoice.delete', entityType: 'invoice', entityId: id, req });
    return res.json({ success: true });
  } catch (err) {
    return res.status(500).json({ error: err.message });
  }
});

module.exports = router;
