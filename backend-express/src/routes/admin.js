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

module.exports = router;
