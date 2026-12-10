-- ============================================================
--  DobbhyPay — Approval System Migration
--  Run once against the dobbyppay database
-- ============================================================

-- 1. Extend role ENUM to include super_admin
ALTER TABLE users
    MODIFY COLUMN role ENUM('admin','super_admin','company','client') NOT NULL DEFAULT 'client';

-- 2. Add admin_approved column (0 = waiting, 1 = approved, -1 = rejected)
ALTER TABLE users
    ADD COLUMN IF NOT EXISTS admin_approved    TINYINT(1) NOT NULL DEFAULT 0 AFTER email_verified,
    ADD COLUMN IF NOT EXISTS superadmin_approved TINYINT(1) NOT NULL DEFAULT 0 AFTER admin_approved;

-- 3. Existing active users are considered already approved by both
UPDATE users
   SET admin_approved = 1, superadmin_approved = 1
 WHERE status = 'active';

-- 4. Insert a default super_admin (change password immediately!)
--    Password: SuperAdmin@123  (bcrypt hash below)
INSERT IGNORE INTO users
    (name, email, password_hash, role, status, email_verified, admin_approved, superadmin_approved)
VALUES
    ('Super Admin', 'superadmin@dobbhypay.com',
     '$2y$12$92IXUNpkjO0rOQ5byMi.Ye4oKoEa3Ro9llC/.og/at2.uheWG/igi',
     'super_admin', 'active', 1, 1, 1);

-- Note: hash above = 'password' for testing. Change immediately via:
--   UPDATE users SET password_hash = PASSWORD_HASH('yourNewPassword', 2, 12)
--   WHERE email = 'superadmin@dobbhypay.com';