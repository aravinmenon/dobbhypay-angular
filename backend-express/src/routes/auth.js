const express = require('express');
const bcrypt = require('bcryptjs');
const pool = require('../db');
const { signToken, requireAuth } = require('../middleware/auth');
const { logActivity } = require('../utils/activity');

const router = express.Router();

// POST /api/auth/register
router.post('/register', async (req, res) => {
  const { name = '', email = '', password = '', company = '', phone = '' } = req.body || {};
  const cleanEmail = String(email).trim().toLowerCase();
  const cleanName = String(name).trim();

  if (!cleanName || !cleanEmail || !password) {
    return res.status(400).json({ error: 'Name, email and password are required.' });
  }
  if (String(password).length < 8) {
    return res.status(400).json({ error: 'Password must be at least 8 characters.' });
  }

  const conn = await pool.getConnection();
  try {
    const [existing] = await conn.query('SELECT id FROM users WHERE email = ?', [cleanEmail]);
    if (existing.length > 0) {
      return res.status(409).json({ error: 'Email already registered.' });
    }

    const hash = await bcrypt.hash(password, 12);
    await conn.beginTransaction();

    const [result] = await conn.query(
      `INSERT INTO users (name, email, password_hash, role, status, phone, admin_approved, superadmin_approved)
       VALUES (?, ?, ?, 'company', 'pending', ?, 0, 0)`,
      [cleanName, cleanEmail, hash, phone || null]
    );
    const userId = result.insertId;

    if (company) {
      await conn.query(
        'INSERT INTO companies (owner_id, name, email, phone) VALUES (?, ?, ?, ?)',
        [userId, String(company).trim(), cleanEmail, phone || null]
      );
    }

    await conn.commit();
    await logActivity({ userId, action: 'user.register', entityType: 'user', entityId: userId, req });
    return res.status(201).json({
      status: 'pending',
      message: 'Registration successful! Your account is awaiting admin approval.',
      user: { id: userId, name: cleanName, email: cleanEmail, role: 'company' },
    });
  } catch (err) {
    await conn.rollback();
    return res.status(500).json({ error: 'Registration failed: ' + err.message });
  } finally {
    conn.release();
  }
});

// POST /api/auth/login
router.post('/login', async (req, res) => {
  const { email = '', identifier = '', username = '', password = '' } = req.body || {};
  const loginId = String(email || identifier || username).trim().toLowerCase();

  if (!loginId || !password) {
    return res.status(400).json({ error: 'Email and password are required.' });
  }

  try {
    const [rows] = await pool.query(
      `SELECT id, name, email, password_hash, role, status, admin_approved, superadmin_approved
       FROM users WHERE email = ? OR name = ? LIMIT 1`,
      [loginId, loginId]
    );
    const user = rows[0];
    if (!user) {
      return res.status(404).json({ error: 'User not found. Please register an account.' });
    }

    const valid = await bcrypt.compare(String(password), String(user.password_hash || ''));
    if (!valid) {
      return res.status(401).json({ error: 'Incorrect password. Please try again.' });
    }

    if (user.status === 'suspended') {
      return res.status(403).json({ error: 'Your account has been suspended.' });
    }
    if (!['admin', 'super_admin'].includes(user.role)) {
      if (Number(user.admin_approved) === 0) {
        return res.status(403).json({ error: 'Your account is awaiting admin approval.' });
      }
      if (Number(user.superadmin_approved) === 0) {
        return res.status(403).json({ error: 'Your account is awaiting super admin activation.' });
      }
      if (user.status !== 'active') {
        return res.status(403).json({ error: 'Your account is not active.' });
      }
    }

    const token = signToken({ id: user.id, email: user.email, role: user.role });
    await logActivity({ userId: user.id, action: 'user.login', entityType: 'user', entityId: user.id, req });
    return res.json({
      token,
      user: { id: user.id, name: user.name, email: user.email, role: user.role, status: user.status },
    });
  } catch (err) {
    return res.status(500).json({ error: 'Login failed: ' + err.message });
  }
});

// GET /api/auth/me
router.get('/me', requireAuth, async (req, res) => {
  try {
    const [rows] = await pool.query(
      'SELECT id, name, email, role, avatar, phone, status, created_at FROM users WHERE id = ?',
      [req.user.id]
    );
    if (!rows[0]) return res.status(404).json({ error: 'User not found.' });
    return res.json(rows[0]);
  } catch (err) {
    return res.status(500).json({ error: err.message });
  }
});

// POST /api/auth/change-password
router.post('/change-password', requireAuth, async (req, res) => {
  const { current_password = '', new_password = '' } = req.body || {};
  if (!current_password || !new_password) {
    return res.status(400).json({ error: 'Current password and new password are required.' });
  }
  if (String(new_password).length < 8) {
    return res.status(400).json({ error: 'New password must be at least 8 characters.' });
  }
  try {
    const [rows] = await pool.query('SELECT id, password_hash FROM users WHERE id = ?', [req.user.id]);
    const user = rows[0];
    if (!user) return res.status(404).json({ error: 'User not found.' });

    const ok = await bcrypt.compare(String(current_password), String(user.password_hash || ''));
    if (!ok) return res.status(401).json({ error: 'Current password is incorrect.' });

    const hash = await bcrypt.hash(String(new_password), 12);
    await pool.query('UPDATE users SET password_hash = ? WHERE id = ?', [hash, user.id]);
    await logActivity({ userId: user.id, action: 'user.change_password', entityType: 'user', entityId: user.id, req });
    return res.json({ message: 'Password updated successfully.' });
  } catch (err) {
    return res.status(500).json({ error: err.message });
  }
});

module.exports = router;
