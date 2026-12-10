-- ════════════════════════════════════════════════════════════
-- DobbypPay — Create Local MySQL Database
-- Run this in phpMyAdmin or MySQL CLI on localhost
-- ════════════════════════════════════════════════════════════

CREATE DATABASE IF NOT EXISTS DobbypPay
  CHARACTER SET utf8mb4
  COLLATE utf8mb4_unicode_ci;

USE DobbypPay;

-- Then import the main schema:
-- SOURCE /path/to/dobbhypay/sql/schema.sql;
-- OR import sql/schema.sql via phpMyAdmin → Import tab

-- ── Quick admin user (run AFTER importing schema.sql) ────────
-- Password: Admin@1234
INSERT INTO users (name, email, password_hash, role, status, email_verified)
VALUES (
  'DobbypPay Admin',
  'admin@dobbhypay.com',
  '$2y$12$92IXUNpkjO0rOQ5byMi.Ye4oKoEa3Ro9llC/.og/at2.uheWG/igi',
  'admin',
  'active',
  1
) ON DUPLICATE KEY UPDATE
  password_hash = '$2y$12$92IXUNpkjO0rOQ5byMi.Ye4oKoEa3Ro9llC/.og/at2.uheWG/igi',
  status = 'active';
