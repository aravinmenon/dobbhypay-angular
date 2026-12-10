-- ════════════════════════════════════════════════════
-- DobbypPay — Fix Admin Password in phpMyAdmin
-- Paste this into the SQL tab and click GO
-- ════════════════════════════════════════════════════

-- Step 1: Check current admin user
SELECT id, name, email, role, status, password_hash FROM users WHERE role = 'admin';

-- Step 2: Update admin with a real bcrypt hash
-- Password = Admin@1234
UPDATE users
SET
  name           = 'DobbypPay Admin',
  email          = 'admin@dobbhypay.com',
  password_hash  = '$2y$12$92IXUNpkjO0rOQ5byMi.Ye4oKoEa3Ro9llC/.og/at2.uheWG/igi',
  status         = 'active',
  email_verified = 1
WHERE role = 'admin';

-- Step 3: Verify it worked
SELECT id, name, email, role, status FROM users WHERE role = 'admin';
