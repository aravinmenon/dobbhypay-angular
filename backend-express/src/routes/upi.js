const express = require('express');
const bcrypt = require('bcryptjs');
const pool = require('../db');
const { logActivity } = require('../utils/activity');

const router = express.Router();

// GET /api/upi/gateway-config
router.get('/gateway-config', (_req, res) => {
  res.json({
    status: 'success',
    merchant_upi_id: process.env.MERCHANT_UPI_ID || '95970720026@okhdfc',
    merchant_payee_name: process.env.MERCHANT_PAYEE_NAME || 'DobbyPay',
  });
});

// GET /api/upi/accounts
router.get('/accounts', async (_req, res) => {
  try {
    const [accounts] = await pool.query(
      'SELECT id, bank_name, account_number, ifsc_code, account_holder, upi_id, balance, is_primary, created_at FROM upi_accounts ORDER BY id ASC'
    );
    return res.json({ success: true, accounts });
  } catch (err) {
    return res.json({ success: false, accounts: [], error: err.message });
  }
});

// POST /api/upi/accounts
router.post('/accounts', async (req, res) => {
  const { bank_name, account_number, ifsc_code, account_holder, upi_id, upi_pin } = req.body || {};
  if (!bank_name || !account_number || !ifsc_code || !account_holder || !upi_id || !upi_pin) {
    return res.status(400).json({ success: false, message: 'All bank account fields and UPI PIN are required.' });
  }

  let formattedUpi = String(upi_id).trim().toLowerCase();
  if (!formattedUpi.includes('@')) formattedUpi += '@dobbypay';
  const maskedAcc = 'XXXXXX' + String(account_number).slice(-4);

  try {
    const pinHash = await bcrypt.hash(String(upi_pin), 10);
    await pool.query(
      `INSERT INTO upi_accounts (bank_name, account_number, ifsc_code, account_holder, upi_id, upi_pin_hash, balance)
       VALUES (?, ?, ?, ?, ?, ?, 25000.00)`,
      [bank_name, maskedAcc, String(ifsc_code).toUpperCase(), account_holder, formattedUpi, pinHash]
    );
    return res.json({ success: true, message: `Bank Account ${bank_name} linked! UPI ID: ${formattedUpi}` });
  } catch (err) {
    return res.status(400).json({ success: false, message: 'Failed to link account: ' + err.message });
  }
});

// POST /api/upi/transfer
router.post('/transfer', async (req, res) => {
  const { sender_upi_id, receiver_upi_id, amount, upi_pin, note = 'UPI Account Transfer' } = req.body || {};
  const amt = Number(amount || 0);
  if (!sender_upi_id || !receiver_upi_id || amt <= 0 || !upi_pin) {
    return res.status(400).json({ success: false, message: 'Sender, Receiver, Amount (> 0), and UPI PIN are required.' });
  }

  const conn = await pool.getConnection();
  try {
    const [senders] = await conn.query('SELECT * FROM upi_accounts WHERE upi_id = ? LIMIT 1', [sender_upi_id]);
    const sender = senders[0];
    if (!sender) return res.status(404).json({ success: false, message: 'Sender UPI ID not found.' });

    const pinOk = await bcrypt.compare(String(upi_pin), sender.upi_pin_hash);
    if (!pinOk) return res.status(401).json({ success: false, message: 'Incorrect UPI PIN.' });
    if (Number(sender.balance) < amt) return res.status(400).json({ success: false, message: 'Insufficient balance.' });

    const [receivers] = await conn.query('SELECT * FROM upi_accounts WHERE upi_id = ? LIMIT 1', [receiver_upi_id]);
    const receiver = receivers[0];
    const txnRef = 'DBP' + Date.now() + Math.floor(1000 + Math.random() * 9000);

    await conn.beginTransaction();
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
