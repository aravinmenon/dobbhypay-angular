const pool = require('../db');

const SUPERADMIN_HASH =
  process.env.SUPERADMIN_PASSWORD_HASH ||
  '$2a$12$RIzItmrektmD6FRUxf9geumx2oeT2fPPQWxJLFPmClT68BsG724zq';
const ADMIN_HASH =
  process.env.ADMIN_PASSWORD_HASH ||
  '$2a$12$r2DvJf6.20vAvHClPRQDrO3tGZK7QNie5yQVnkSoL9v9JickW7SGy';

async function ensureAdminSchemaAndUsers() {
  try {
    // Ensure role ENUM includes super_admin
    await pool.query(
      "ALTER TABLE users MODIFY COLUMN role ENUM('super_admin','admin','company','client') NOT NULL DEFAULT 'client'"
    );

    // Ensure approval columns exist
    const [cols] = await pool.query(
      "SELECT COLUMN_NAME FROM INFORMATION_SCHEMA.COLUMNS WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = 'users' AND COLUMN_NAME IN ('admin_approved', 'superadmin_approved')"
    );
    const existing = new Set(cols.map((c) => c.COLUMN_NAME));
    if (!existing.has('admin_approved')) {
      await pool.query('ALTER TABLE users ADD COLUMN admin_approved TINYINT(1) NOT NULL DEFAULT 0');
    }
    if (!existing.has('superadmin_approved')) {
      await pool.query('ALTER TABLE users ADD COLUMN superadmin_approved TINYINT(1) NOT NULL DEFAULT 0');
    }

    // Ensure invoices table has doc_type (invoice|quote) and recurrence columns
    const [invCols] = await pool.query(
      "SELECT COLUMN_NAME FROM INFORMATION_SCHEMA.COLUMNS WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = 'invoices' AND COLUMN_NAME IN ('doc_type', 'recurrence')"
    );
    const existingInv = new Set(invCols.map((c) => c.COLUMN_NAME));
    if (!existingInv.has('doc_type')) {
      await pool.query("ALTER TABLE invoices ADD COLUMN doc_type ENUM('invoice','quote') NOT NULL DEFAULT 'invoice'");
    }
    if (!existingInv.has('recurrence')) {
      await pool.query("ALTER TABLE invoices ADD COLUMN recurrence ENUM('none','monthly','quarterly','yearly') NOT NULL DEFAULT 'none'");
    }

    // Ensure subscriptions, api_keys, and webhooks tables exist
    await pool.query(`
      CREATE TABLE IF NOT EXISTS subscriptions (
        id INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
        user_id INT UNSIGNED NOT NULL,
        plan_slug VARCHAR(50) NOT NULL,
        plan_name VARCHAR(100) NOT NULL,
        billing_cycle ENUM('monthly','yearly') NOT NULL DEFAULT 'monthly',
        amount DECIMAL(10,2) NOT NULL,
        currency CHAR(3) NOT NULL DEFAULT 'INR',
        payment_method ENUM('upi_autopay','paypal','card') NOT NULL DEFAULT 'upi_autopay',
        status ENUM('active','past_due','cancelled') NOT NULL DEFAULT 'active',
        next_billing_date DATE NOT NULL,
        created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
        updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
      ) ENGINE=InnoDB
    `);

    await pool.query(`
      CREATE TABLE IF NOT EXISTS api_keys (
        id INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
        user_id INT UNSIGNED NOT NULL,
        name VARCHAR(100) NOT NULL,
        key_prefix VARCHAR(20) NOT NULL,
        key_hash VARCHAR(255) NOT NULL,
        created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
      ) ENGINE=InnoDB
    `);

    await pool.query(`
      CREATE TABLE IF NOT EXISTS webhooks (
        id INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
        user_id INT UNSIGNED NOT NULL,
        url VARCHAR(500) NOT NULL,
        events VARCHAR(255) NOT NULL DEFAULT 'invoice.paid,subscription.renewed',
        secret VARCHAR(128) NOT NULL,
        is_active TINYINT(1) NOT NULL DEFAULT 1,
        created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
      ) ENGINE=InnoDB
    `);

    // Passwords are set only when the account is first created. Restarts never overwrite
    // a password that was changed later (via Change Password, reset, or SQL).
    // Upsert Super Admin
    await pool.query(
      `INSERT INTO users (name, email, password_hash, role, status, email_verified, admin_approved, superadmin_approved)
       VALUES ('DobbyPay Super Admin', 'superadmin@dobbhypay.com', ?, 'super_admin', 'active', 1, 1, 1)
       ON DUPLICATE KEY UPDATE
         role = 'super_admin',
         status = 'active',
         email_verified = 1,
         admin_approved = 1,
         superadmin_approved = 1`,
      [SUPERADMIN_HASH]
    );

    // Upsert Admin
    await pool.query(
      `INSERT INTO users (name, email, password_hash, role, status, email_verified, admin_approved, superadmin_approved)
       VALUES ('DobbyPay Admin', 'admin@dobbhypay.com', ?, 'admin', 'active', 1, 1, 1)
       ON DUPLICATE KEY UPDATE
         role = 'admin',
         status = 'active',
         email_verified = 1,
         admin_approved = 1,
         superadmin_approved = 1`,
      [ADMIN_HASH]
    );

    console.log('Admin and Super Admin accounts verified in MySQL.');
  } catch (err) {
    console.warn('Admin bootstrap skipped (MySQL not reachable or error):', err.message);
  }
}

module.exports = { ensureAdminSchemaAndUsers };
