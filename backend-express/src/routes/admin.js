const express = require('express');
const bcrypt = require('bcryptjs');
const pool = require('../db');
const { requireAuth, requireRole } = require('../middleware/auth');
const { logActivity } = require('../utils/activity');
const { sendMail } = require('../utils/mailer');

const router = express.Router();

const ALLOWED_ROLES = new Set(['client', 'company', 'admin', 'super_admin']);

// GET /api/admin/users (admin & super_admin)
router.get('/users', requireAuth, requireRole('admin', 'super_admin'), async (_req, res) => {
  try {
    const [users] = await pool.query(
      `SELECT id, name, email, role, status, phone, admin_approved, superadmin_approved, created_at
       FROM users
       ORDER BY id DESC`
    );
    return res.json({ success: true, users });
  } catch (err) {
    return res.status(500).json({ error: err.message });
  }
});

// POST /api/admin/users/:id/admin-approve (admin & super_admin)
router.post('/users/:id/admin-approve', requireAuth, requireRole('admin', 'super_admin'), async (req, res) => {
  const id = Number(req.params.id);
  try {
    const [result] = await pool.query(
      `UPDATE users
       SET admin_approved = 1,
           status = CASE WHEN superadmin_approved = 1 THEN 'active' ELSE status END
       WHERE id = ?`,
      [id]
    );
    if (result.affectedRows === 0) return res.status(404).json({ error: 'User not found.' });

    await logActivity({ userId: req.user.id, action: 'admin.approve_user', entityType: 'user', entityId: id, req });
    return res.json({ success: true, message: `User #${id} approved by Admin.` });
  } catch (err) {
    return res.status(500).json({ error: err.message });
  }
});

// POST /api/admin/users/:id/superadmin-approve (super_admin only)
router.post('/users/:id/superadmin-approve', requireAuth, requireRole('super_admin'), async (req, res) => {
  const id = Number(req.params.id);
  try {
    const [result] = await pool.query(
      `UPDATE users
       SET admin_approved = 1, superadmin_approved = 1, status = 'active'
       WHERE id = ?`,
      [id]
    );
    if (result.affectedRows === 0) return res.status(404).json({ error: 'User not found.' });

    await logActivity({ userId: req.user.id, action: 'superadmin.activate_user', entityType: 'user', entityId: id, req });

    const [uRows] = await pool.query('SELECT name, email FROM users WHERE id = ?', [id]);
    const target = uRows[0];
    let emailResult = { sent: false };
    if (target?.email) {
      emailResult = await sendMail({
        to: target.email,
        subject: 'Your DobbyPay account is now active',
        text: `Hi ${target.name || 'there'},\n\nYour DobbyPay account has been approved and activated. You can now sign in and start sending invoices.\n\n— DobbyPay Team`,
      });
    }
    return res.json({
      success: true,
      message: `User #${id} activated by Super Admin.`,
      email_sent: emailResult.sent,
    });
  } catch (err) {
    return res.status(500).json({ error: err.message });
  }
});

// POST /api/admin/users/:id/reject (admin & super_admin)
router.post('/users/:id/reject', requireAuth, requireRole('admin', 'super_admin'), async (req, res) => {
  const id = Number(req.params.id);
  if (id === req.user.id) {
    return res.status(400).json({ error: 'You cannot suspend your own account.' });
  }
  try {
    const [result] = await pool.query(
      `UPDATE users SET status = 'suspended', admin_approved = -1 WHERE id = ?`,
      [id]
    );
    if (result.affectedRows === 0) return res.status(404).json({ error: 'User not found.' });

    await logActivity({ userId: req.user.id, action: 'admin.suspend_user', entityType: 'user', entityId: id, req });
    return res.json({ success: true, message: `User #${id} suspended.` });
  } catch (err) {
    return res.status(500).json({ error: err.message });
  }
});

// PATCH /api/admin/users/:id/role (super_admin only)
router.patch('/users/:id/role', requireAuth, requireRole('super_admin'), async (req, res) => {
  const id = Number(req.params.id);
  const role = String(req.body?.role || '').trim();
  if (!ALLOWED_ROLES.has(role)) {
    return res.status(400).json({ error: 'Invalid role.' });
  }
  try {
    const [result] = await pool.query('UPDATE users SET role = ? WHERE id = ?', [role, id]);
    if (result.affectedRows === 0) return res.status(404).json({ error: 'User not found.' });

    await logActivity({ userId: req.user.id, action: `superadmin.set_role:${role}`, entityType: 'user', entityId: id, req });
    return res.json({ success: true, role });
  } catch (err) {
    return res.status(500).json({ error: err.message });
  }
});

// POST /api/admin/users/:id/reset-password (super_admin only)
router.post('/users/:id/reset-password', requireAuth, requireRole('super_admin'), async (req, res) => {
  const id = Number(req.params.id);
  const newPassword = String(req.body?.password || '');
  if (newPassword.length < 8) {
    return res.status(400).json({ error: 'Password must be at least 8 characters.' });
  }
  try {
    const hash = await bcrypt.hash(newPassword, 12);
    const [result] = await pool.query('UPDATE users SET password_hash = ? WHERE id = ?', [hash, id]);
    if (result.affectedRows === 0) return res.status(404).json({ error: 'User not found.' });

    await logActivity({ userId: req.user.id, action: 'superadmin.reset_password', entityType: 'user', entityId: id, req });
    return res.json({ success: true, message: `Password updated for user #${id}.` });
  } catch (err) {
    return res.status(500).json({ error: err.message });
  }
});

// GET /api/admin/upi-accounts (admin & super_admin): full registry including balances
router.get('/upi-accounts', requireAuth, requireRole('admin', 'super_admin'), async (_req, res) => {
  try {
    const [accounts] = await pool.query(
      `SELECT id, bank_name, account_number, ifsc_code, account_holder, upi_id, balance, created_at
       FROM upi_accounts ORDER BY id DESC`
    );
    return res.json({ success: true, accounts });
  } catch (err) {
    return res.status(500).json({ error: err.message });
  }
});

// GET /api/admin/transactions (admin & super_admin): all UPI transactions plus amount totals
router.get('/transactions', requireAuth, requireRole('admin', 'super_admin'), async (req, res) => {
  const limit = Math.min(Math.max(Number(req.query.limit) || 100, 1), 500);
  try {
    const [[totals]] = await pool.query(
      `SELECT COUNT(*) AS count, COALESCE(SUM(amount), 0) AS volume,
              COALESCE(SUM(CASE WHEN DATE(created_at) = CURDATE() THEN amount ELSE 0 END), 0) AS today_volume,
              COALESCE(SUM(CASE WHEN DATE(created_at) = CURDATE() THEN 1 ELSE 0 END), 0) AS today_count
       FROM upi_transactions WHERE status = 'SUCCESS'`
    );
    const [transactions] = await pool.query(
      'SELECT id, txn_ref, sender_upi_id, sender_name, receiver_upi_id, receiver_name, amount, status, note, created_at FROM upi_transactions ORDER BY id DESC LIMIT ?',
      [limit]
    );
    const [[balances]] = await pool.query('SELECT COALESCE(SUM(balance), 0) AS total_balance, COUNT(*) AS accounts FROM upi_accounts');
    return res.json({
      success: true,
      summary: {
        total_count: Number(totals.count),
        total_volume: Number(totals.volume),
        today_count: Number(totals.today_count),
        today_volume: Number(totals.today_volume),
        total_balance: Number(balances.total_balance),
        accounts: Number(balances.accounts),
      },
      transactions,
    });
  } catch (err) {
    return res.status(500).json({ error: err.message });
  }
});

// PUT /api/admin/gateway-config (admin & super_admin: change Merchant UPI ID & Payee Name)
router.put('/gateway-config', requireAuth, requireRole('admin', 'super_admin'), async (req, res) => {
  const upiId = String(req.body?.merchant_upi_id || '').trim().toLowerCase();
  const payeeName = String(req.body?.merchant_payee_name || 'DobbyPay').trim();

  if (!/^[a-z0-9._-]{2,}@[a-z0-9]{2,}$/.test(upiId)) {
    return res.status(400).json({ error: 'Enter a valid UPI ID (e.g. yourname@okhdfc).' });
  }
  if (!payeeName) {
    return res.status(400).json({ error: 'Payee name is required.' });
  }

  try {
    await pool.query(
      `INSERT INTO system_settings (setting_key, setting_value, category)
       VALUES ('merchant_upi_id', ?, 'payments'), ('merchant_payee_name', ?, 'payments')
       ON DUPLICATE KEY UPDATE setting_value = VALUES(setting_value)`,
      [upiId, payeeName]
    );
    await logActivity({
      userId: req.user.id,
      action: `admin.update_merchant_upi:${upiId}`,
      entityType: 'system_settings',
      req,
    });
    return res.json({
      success: true,
      merchant_upi_id: upiId,
      merchant_payee_name: payeeName,
      message: `Merchant UPI updated to ${upiId} (${payeeName}).`,
    });
  } catch (err) {
    return res.status(500).json({ error: err.message });
  }
});

// AI Builder: turns a requirement into starter code (website, backend function, or APK config).
// Output is returned to the admin for review and download only. Nothing is executed or written on the server.
const BUILDER_SYSTEM_PROMPTS = {
  website:
    'You generate a single-file static website. Return ONLY JSON: {"summary": string, "files": [{"path": string, "content": string}], "build_steps": [string]}. Use a black (#0a0a0a) and orange (#FF6B00) theme. Do not load scripts from unknown hosts.',
  function:
    'You generate one Node.js CommonJS Express handler: module.exports = async function handler(req, res). Return ONLY JSON with the same shape. Never read environment secrets or touch the filesystem.',
  apk:
    'You generate Capacitor configuration files for an Android wrapper of the DobbyPay web app. Return ONLY JSON with the same shape.',
};

function escapeHtml(value) {
  return String(value).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
}

// POST /api/admin/ai-builder (admin & super_admin)
router.post('/ai-builder', requireAuth, requireRole('admin', 'super_admin'), async (req, res) => {
  const prompt = String(req.body?.prompt || '').trim().slice(0, 4000);
  const target = ['website', 'function', 'apk'].includes(req.body?.target) ? req.body.target : 'website';
  if (!prompt) return res.status(400).json({ error: 'Requirement prompt is required.' });

  const apiKey = process.env.OPENAI_API_KEY;
  if (apiKey) {
    try {
      const r = await fetch('https://api.openai.com/v1/chat/completions', {
        method: 'POST',
        headers: { Authorization: `Bearer ${apiKey}`, 'Content-Type': 'application/json' },
        body: JSON.stringify({
          model: process.env.OPENAI_MODEL || 'gpt-4o-mini',
          response_format: { type: 'json_object' },
          messages: [
            { role: 'system', content: BUILDER_SYSTEM_PROMPTS[target] },
            { role: 'user', content: prompt },
          ],
        }),
        signal: AbortSignal.timeout(30000),
      });
      const data = await r.json();
      const parsed = JSON.parse(data.choices?.[0]?.message?.content || '{}');
      if (Array.isArray(parsed.files) && parsed.files.length > 0) {
        return res.json({
          success: true,
          source: 'ai',
          summary: String(parsed.summary || ''),
          files: parsed.files.map((f) => ({ path: String(f.path), content: String(f.content) })),
          build_steps: Array.isArray(parsed.build_steps) ? parsed.build_steps.map(String) : [],
        });
      }
    } catch {
      // Fall back to the starter templates below
    }
  }

  let files;
  let buildSteps;
  if (target === 'function') {
    const commentLines = prompt.split(/\r?\n/).map((l) => `// ${l}`).join('\n');
    files = [
      {
        path: 'handler.js',
        content: `${commentLines}\n\nmodule.exports = async function handler(req, res) {\n  return res.json({ ok: true, requirement: ${JSON.stringify(prompt)} });\n};\n`,
      },
    ];
    buildSteps = ['Mount handler.js on an Express route inside backend-express/src/routes', 'Commit and deploy'];
  } else if (target === 'apk') {
    files = [
      {
        path: 'capacitor.config.json',
        content: JSON.stringify(
          {
            appId: 'com.dobbypay.app',
            appName: 'DobbyPay',
            webDir: 'dist/frontend-angular/browser',
            server: { url: 'https://dobbypay-web.onrender.com', cleartext: false },
          },
          null,
          2
        ),
      },
    ];
    buildSteps = [
      'Run the GitHub Actions workflow "Build DobbyPay Android APK" (Actions tab, Run workflow)',
      'Download app-debug.apk from the run artifacts and install it on an Android phone',
    ];
  } else {
    files = [
      {
        path: 'index.html',
        content: `<!doctype html>\n<html lang="en">\n<head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>DobbyPay Generated Site</title>\n<style>body{margin:0;min-height:100vh;display:grid;place-items:center;background:#0a0a0a;color:#fff;font-family:system-ui,sans-serif;padding:40px;text-align:center}h1{color:#FF6B00}p{color:#ccc;max-width:640px;white-space:pre-wrap}</style>\n</head>\n<body><main><h1>DobbyPay</h1><p>${escapeHtml(prompt)}</p></main></body>\n</html>\n`,
      },
    ];
    buildSteps = ['Save index.html and open it in a browser, or deploy it to any static host'];
  }

  return res.json({
    success: true,
    source: 'template',
    summary: `Starter ${target} generated from your requirement. Set OPENAI_API_KEY on Render for full AI generation.`,
    files,
    build_steps: buildSteps,
  });
});

// POST /api/admin/check-bank-account (admin & super_admin)
// Verifies the IFSC branch via the public IFSC directory and looks up the
// DobbyPay ledger balance for a registered UPI account. It does NOT fetch the
// live balance from the bank itself (that requires a bank/aggregator API).
router.post('/check-bank-account', requireAuth, requireRole('admin', 'super_admin'), async (req, res) => {
  const digits = String(req.body?.account_number || '').replace(/\D/g, '');
  const cleanIfsc = String(req.body?.ifsc_code || '').trim().toUpperCase();

  if (!/^[A-Z]{4}0[A-Z0-9]{6}$/.test(cleanIfsc)) {
    return res.status(400).json({ error: 'Invalid IFSC code format (e.g. HDFC0001234).' });
  }
  if (digits.length < 6 || digits.length > 18) {
    return res.status(400).json({ error: 'Account number must be 6 to 18 digits.' });
  }
  const last4 = digits.slice(-4);

  // 1. Verify bank and branch from the public IFSC directory
  let bank = null;
  let ifscVerified = false;
  try {
    const r = await fetch(`https://ifsc.razorpay.com/${cleanIfsc}`, { signal: AbortSignal.timeout(8000) });
    if (r.ok) {
      const info = await r.json();
      bank = { name: info.BANK, branch: info.BRANCH, city: info.CITY, state: info.STATE };
      ifscVerified = true;
    }
  } catch {
    ifscVerified = false;
  }

  try {
    // 2. Look up the DobbyPay ledger account (masked number is stored as XXXXXX1234)
    const [rows] = await pool.query(
      `SELECT id, upi_id, account_holder, bank_name, ifsc_code, balance
       FROM upi_accounts
       WHERE ifsc_code = ? AND RIGHT(account_number, 4) = ?
       LIMIT 1`,
      [cleanIfsc, last4]
    );
    const ledger = rows[0] || null;

    await logActivity({
      userId: req.user.id,
      action: `admin.bank_check:${cleanIfsc}:XXXX${last4}`,
      entityType: 'upi_account',
      entityId: ledger?.id ?? null,
      req,
    });

    return res.json({
      success: true,
      ifsc_verified: ifscVerified,
      bank,
      account_masked: `XXXXXX${last4}`,
      dobbypay_ledger: ledger
        ? {
            upi_id: ledger.upi_id,
            account_holder: ledger.account_holder,
            bank_name: ledger.bank_name,
            balance_inr: Number(ledger.balance),
          }
        : null,
      note: ledger
        ? 'Balance is the DobbyPay ledger balance, not the live bank balance.'
        : 'No DobbyPay ledger account matches this account. Live bank balance needs a bank or Account Aggregator API.',
    });
  } catch (err) {
    return res.status(500).json({ error: err.message });
  }
});

module.exports = router;
