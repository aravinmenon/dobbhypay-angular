const express = require('express');
const bcrypt = require('bcryptjs');
const rateLimit = require('express-rate-limit');
const pool = require('../db');
const { requireAuth, requireRole } = require('../middleware/auth');
const { logActivity } = require('../utils/activity');

// Brute-force protection for 4-digit UPI PIN transfers
const transferLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 30,
  standardHeaders: true,
  legacyHeaders: false,
  message: { success: false, message: 'Too many transfer attempts. Please try again in 15 minutes.' },
});

const ADMIN_ROLES = ['admin', 'super_admin'];

const router = express.Router();

// GET /api/upi/gateway-config (reads from system_settings first, falls back to env)
router.get('/gateway-config', async (_req, res) => {
  let merchantUpiId = process.env.MERCHANT_UPI_ID || '95970720026@okhdfc';
  let merchantPayeeName = process.env.MERCHANT_PAYEE_NAME || 'DobbyPay';
  try {
    const [rows] = await pool.query(
      "SELECT setting_key, setting_value FROM system_settings WHERE setting_key IN ('merchant_upi_id', 'merchant_payee_name')"
    );
    for (const r of rows) {
      if (r.setting_key === 'merchant_upi_id' && r.setting_value) merchantUpiId = r.setting_value;
      if (r.setting_key === 'merchant_payee_name' && r.setting_value) merchantPayeeName = r.setting_value;
    }
  } catch {
    // Fallback to env defaults if table unavailable
  }
  return res.json({
    status: 'success',
    merchant_upi_id: merchantUpiId,
    merchant_payee_name: merchantPayeeName,
  });
});

// GET /api/upi/accounts
// Public list: only the fields needed to pick a sender/receiver.
// Balances and account numbers are admin-only (see /api/admin/upi-accounts).
router.get('/accounts', async (_req, res) => {
  try {
    const [accounts] = await pool.query(
      'SELECT id, bank_name, account_holder, upi_id FROM upi_accounts ORDER BY id ASC'
    );
    return res.json({ success: true, accounts });
  } catch (err) {
    return res.json({ success: false, accounts: [], error: err.message });
  }
});

// GET /api/upi/validate?upi_id=...
router.get('/validate', async (req, res) => {
  const raw = String(req.query.upi_id || '').trim().toLowerCase();
  const formatOk = /^[a-z0-9._-]{2,}@[a-z0-9]{2,}$/.test(raw);
  if (!formatOk) {
    return res.json({
      success: true,
      valid: false,
      registered: false,
      message: 'Invalid UPI ID format. Example: name@dobbypay or 9876543210@okhdfc',
    });
  }

  try {
    const [rows] = await pool.query(
      'SELECT id, bank_name, ifsc_code, account_holder, upi_id FROM upi_accounts WHERE upi_id = ? LIMIT 1',
      [raw]
    );
    if (rows[0]) {
      return res.json({
        success: true,
        valid: true,
        registered: true,
        source: 'dobbypay',
        account: rows[0],
        message: `Verified (DobbyPay): ${rows[0].account_holder} (${rows[0].bank_name})`,
      });
    }

    // Live third-party NPCI VPA verification via Razorpay (when keys are configured)
    const rzpKey = process.env.RAZORPAY_KEY_ID;
    const rzpSecret = process.env.RAZORPAY_KEY_SECRET;
    if (rzpKey && rzpSecret) {
      try {
        const auth = Buffer.from(`${rzpKey}:${rzpSecret}`).toString('base64');
        const r = await fetch('https://api.razorpay.com/v1/payments/validate/vpa', {
          method: 'POST',
          headers: {
            Authorization: `Basic ${auth}`,
            'Content-Type': 'application/json',
          },
          body: JSON.stringify({ vpa: raw }),
          signal: AbortSignal.timeout(8000),
        });
        const data = await r.json();
        if (r.ok && data?.success) {
          return res.json({
            success: true,
            valid: true,
            registered: true,
            source: 'razorpay',
            account: {
              upi_id: data.vpa || raw,
              account_holder: data.customer_name || 'Verified UPI Holder',
              bank_name: raw.split('@')[1]?.toUpperCase() || 'UPI',
            },
            message: `Verified via NPCI: ${data.customer_name || 'Valid UPI'} (${data.vpa || raw})`,
          });
        }
        return res.json({
          success: true,
          valid: false,
          registered: false,
          source: 'razorpay',
          message: data?.error?.description || 'UPI ID does not exist on NPCI.',
        });
      } catch (e) {
        return res.json({
          success: true,
          valid: true,
          registered: false,
          source: 'format',
          message: 'Valid UPI format (third-party verification temporarily unreachable).',
        });
      }
    }

    return res.json({
      success: true,
      valid: true,
      registered: false,
      source: 'format',
      message: 'Valid UPI format. Set RAZORPAY_KEY_ID & RAZORPAY_KEY_SECRET in Render to verify real NPCI name.',
    });
  } catch (err) {
    return res.status(500).json({ success: false, message: err.message });
  }
});

// POST /api/upi/accounts (Bank-side register / generate new UPI ID)
router.post('/accounts', requireAuth, requireRole(...ADMIN_ROLES), async (req, res) => {
  const { bank_name, account_number, ifsc_code, account_holder, upi_id, upi_pin, balance } = req.body || {};
  if (!bank_name || !account_number || !ifsc_code || !account_holder || !upi_pin) {
    return res.status(400).json({ success: false, message: 'Bank name, account number, IFSC, account holder, and 4-digit UPI PIN are required.' });
  }

  const cleanIfsc = String(ifsc_code).trim().toUpperCase();
  if (!/^[A-Z]{4}0[A-Z0-9]{6}$/.test(cleanIfsc)) {
    return res.status(400).json({ success: false, message: 'Invalid IFSC code format (e.g. HDFC0001234).' });
  }
  if (!/^\d{4}$/.test(String(upi_pin))) {
    return res.status(400).json({ success: false, message: 'UPI PIN must be exactly 4 digits.' });
  }

  let formattedUpi = String(upi_id || '').trim().toLowerCase();
  if (!formattedUpi) {
    const slug = String(account_holder).toLowerCase().replace(/[^a-z0-9]/g, '').slice(0, 12) || 'user';
    const tail = String(account_number).replace(/\D/g, '').slice(-4) || Math.floor(1000 + Math.random() * 9000);
    formattedUpi = `${slug}${tail}@dobbypay`;
  } else if (!formattedUpi.includes('@')) {
    formattedUpi += '@dobbypay';
  }

  const maskedAcc = 'XXXXXX' + String(account_number).slice(-4);
  const initialBalance = balance !== undefined && Number(balance) >= 0 ? Number(balance) : 0;

  try {
    const [dup] = await pool.query('SELECT id FROM upi_accounts WHERE upi_id = ? LIMIT 1', [formattedUpi]);
    if (dup.length > 0) {
      return res.status(409).json({ success: false, message: `UPI ID ${formattedUpi} is already registered.` });
    }

    const pinHash = await bcrypt.hash(String(upi_pin), 10);
    const [result] = await pool.query(
      `INSERT INTO upi_accounts (bank_name, account_number, ifsc_code, account_holder, upi_id, upi_pin_hash, balance)
       VALUES (?, ?, ?, ?, ?, ?, ?)`,
      [String(bank_name).trim(), maskedAcc, cleanIfsc, String(account_holder).trim(), formattedUpi, pinHash, initialBalance]
    );
    await logActivity({ action: `upi.register:${formattedUpi}`, entityType: 'upi_account', entityId: result.insertId, req });
    return res.status(201).json({
      success: true,
      id: result.insertId,
      upi_id: formattedUpi,
      message: `Bank Account ${bank_name} registered! UPI ID: ${formattedUpi}`,
    });
  } catch (err) {
    return res.status(400).json({ success: false, message: 'Failed to register UPI account: ' + err.message });
  }
});

// PUT /api/upi/accounts/:id
router.put('/accounts/:id', requireAuth, requireRole(...ADMIN_ROLES), async (req, res) => {
  const id = Number(req.params.id);
  const { bank_name, ifsc_code, account_holder, balance } = req.body || {};
  try {
    const [result] = await pool.query(
      `UPDATE upi_accounts
       SET bank_name = COALESCE(?, bank_name),
           ifsc_code = COALESCE(?, ifsc_code),
           account_holder = COALESCE(?, account_holder),
           balance = COALESCE(?, balance)
       WHERE id = ?`,
      [bank_name || null, ifsc_code ? String(ifsc_code).toUpperCase() : null, account_holder || null, balance !== undefined ? Number(balance) : null, id]
    );
    if (result.affectedRows === 0) return res.status(404).json({ success: false, message: 'UPI account not found.' });
    await logActivity({ action: 'upi.update', entityType: 'upi_account', entityId: id, req });
    return res.json({ success: true, message: `UPI account #${id} updated.` });
  } catch (err) {
    return res.status(500).json({ success: false, message: err.message });
  }
});

// DELETE /api/upi/accounts/:id
router.delete('/accounts/:id', requireAuth, requireRole(...ADMIN_ROLES), async (req, res) => {
  const id = Number(req.params.id);
  try {
    const [result] = await pool.query('DELETE FROM upi_accounts WHERE id = ?', [id]);
    if (result.affectedRows === 0) return res.status(404).json({ success: false, message: 'UPI account not found.' });
    await logActivity({ action: 'upi.delete', entityType: 'upi_account', entityId: id, req });
    return res.json({ success: true, message: `UPI account #${id} deleted.` });
  } catch (err) {
    return res.status(500).json({ success: false, message: err.message });
  }
});

// POST /api/upi/transfer
router.post('/transfer', transferLimiter, async (req, res) => {
  const { sender_upi_id, receiver_upi_id, amount, upi_pin, note = 'UPI Account Transfer' } = req.body || {};
  const amt = Number(amount || 0);
  if (!sender_upi_id || !receiver_upi_id || amt <= 0 || !upi_pin) {
    return res.status(400).json({ success: false, message: 'Sender, Receiver, Amount (> 0), and UPI PIN are required.' });
  }
  if (String(sender_upi_id).toLowerCase() === String(receiver_upi_id).toLowerCase()) {
    return res.status(400).json({ success: false, message: 'Sender and receiver must be different accounts.' });
  }

  const conn = await pool.getConnection();
  try {
    await conn.beginTransaction();

    // Lock both rows in a fixed (id) order: the balance check and debit happen under the lock,
    // which prevents double-spending and deadlocks between simultaneous transfers.
    const [rows] = await conn.query(
      'SELECT * FROM upi_accounts WHERE upi_id IN (?, ?) ORDER BY id FOR UPDATE',
      [sender_upi_id, receiver_upi_id]
    );
    const sender = rows.find((r) => r.upi_id.toLowerCase() === String(sender_upi_id).toLowerCase());
    const receiver = rows.find((r) => r.upi_id.toLowerCase() === String(receiver_upi_id).toLowerCase()) || null;

    if (!sender) {
      await conn.rollback();
      return res.status(404).json({ success: false, message: 'Sender UPI ID not found.' });
    }
    const pinOk = await bcrypt.compare(String(upi_pin), sender.upi_pin_hash);
    if (!pinOk) {
      await conn.rollback();
      return res.status(401).json({ success: false, message: 'Incorrect UPI PIN.' });
    }
    if (Number(sender.balance) < amt) {
      await conn.rollback();
      return res.status(400).json({ success: false, message: 'Insufficient balance.' });
    }

    const txnRef = 'DBP' + Date.now() + Math.floor(1000 + Math.random() * 9000);

    await conn.query('UPDATE upi_accounts SET balance = balance - ? WHERE id = ?', [amt, sender.id]);
    if (receiver) {
      await conn.query('UPDATE upi_accounts SET balance = balance + ? WHERE id = ?', [amt, receiver.id]);
    }
    await conn.query(
      `INSERT INTO upi_transactions (sender_upi_id, receiver_upi_id, sender_name, receiver_name, amount, txn_ref, status, note)
       VALUES (?, ?, ?, ?, ?, ?, 'SUCCESS', ?)`,
      [sender_upi_id, receiver_upi_id, sender.account_holder, receiver ? receiver.account_holder : 'External Payee', amt, txnRef, note]
    );

    // Auto-reconcile invoice if note contains an invoice number (e.g. INV-2026-12345)
    let matchedInvoice = null;
    const invMatch = String(note || '').match(/INV-\d{4}-\d+/i);
    if (invMatch) {
      const invNum = invMatch[0].toUpperCase();
      const [invRows] = await conn.query(
        "SELECT id, invoice_number, total FROM invoices WHERE invoice_number = ? AND status != 'paid' LIMIT 1",
        [invNum]
      );
      if (invRows[0] && amt >= Number(invRows[0].total)) {
        await conn.query("UPDATE invoices SET status = 'paid', paid_at = NOW() WHERE id = ?", [invRows[0].id]);
        matchedInvoice = invRows[0].invoice_number;
      }
    }

    await conn.commit();
    await logActivity({
      action: matchedInvoice ? `upi.transfer.paid:${matchedInvoice}` : `upi.transfer:${txnRef}`,
      entityType: 'upi_transfer',
      req,
    });

    return res.json({
      success: true,
      message: matchedInvoice
        ? `Payment Successful! ₹${amt.toFixed(2)} sent and Invoice ${matchedInvoice} marked PAID.`
        : `Payment Successful! ₹${amt.toFixed(2)} sent to ${receiver_upi_id}`,
      txn_ref: txnRef,
      new_balance: Number(sender.balance) - amt,
      matched_invoice: matchedInvoice,
    });
  } catch (err) {
    await conn.rollback();
    return res.status(500).json({ success: false, message: err.message });
  } finally {
    conn.release();
  }
});

// GET /api/upi/history
router.get('/history', async (req, res) => {
  try {
    const upiId = String(req.query.upi_id || '').trim().toLowerCase();
    const [transactions] = upiId
      ? await pool.query(
          'SELECT * FROM upi_transactions WHERE sender_upi_id = ? OR receiver_upi_id = ? ORDER BY id DESC LIMIT 50',
          [upiId, upiId]
        )
      : await pool.query('SELECT * FROM upi_transactions ORDER BY id DESC LIMIT 50');
    return res.json({ success: true, transactions });
  } catch (err) {
    return res.json({ success: false, transactions: [], error: err.message });
  }
});

module.exports = router;
