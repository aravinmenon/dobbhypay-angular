-- ============================================================
-- DobbypPay Database Schema
-- MySQL 5.7+ / MariaDB 10.3+
-- ============================================================

CREATE DATABASE IF NOT EXISTS DobbypPay CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
USE DobbypPay;

-- ============================================================
-- USERS
-- ============================================================
CREATE TABLE IF NOT EXISTS users (
    id             INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
    name           VARCHAR(120) NOT NULL,
    email          VARCHAR(191) NOT NULL UNIQUE,
    password_hash  VARCHAR(255) NOT NULL,
    role           ENUM('admin','company','client') NOT NULL DEFAULT 'client',
    avatar         VARCHAR(255) DEFAULT NULL,
    phone          VARCHAR(20)  DEFAULT NULL,
    status         ENUM('active','suspended','pending') DEFAULT 'pending',
    email_verified TINYINT(1)   DEFAULT 0,
    created_at     TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at     TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
) ENGINE=InnoDB;

-- ============================================================
-- COMPANIES
-- ============================================================
CREATE TABLE IF NOT EXISTS companies (
    id          INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
    owner_id    INT UNSIGNED NOT NULL,
    name        VARCHAR(191) NOT NULL,
    logo        VARCHAR(255) DEFAULT NULL,
    address     TEXT,
    city        VARCHAR(100),
    country     VARCHAR(100) DEFAULT 'India',
    gst_number  VARCHAR(50)  DEFAULT NULL,
    website     VARCHAR(255) DEFAULT NULL,
    email       VARCHAR(191) NOT NULL,
    phone       VARCHAR(20)  DEFAULT NULL,
    currency    CHAR(3)      DEFAULT 'USD',
    timezone    VARCHAR(50)  DEFAULT 'Asia/Kolkata',
    created_at  TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (owner_id) REFERENCES users(id) ON DELETE CASCADE
) ENGINE=InnoDB;

-- ============================================================
-- PLANS / SUBSCRIPTIONS
-- ============================================================
CREATE TABLE IF NOT EXISTS plans (
    id           INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
    name         VARCHAR(100) NOT NULL,
    slug         VARCHAR(100) NOT NULL UNIQUE,
    description  TEXT,
    price        DECIMAL(10,2) NOT NULL,
    billing_cycle ENUM('monthly','quarterly','yearly','one_time') DEFAULT 'monthly',
    features     JSON,
    max_invoices INT UNSIGNED DEFAULT 100,
    max_clients  INT UNSIGNED DEFAULT 10,
    is_active    TINYINT(1) DEFAULT 1,
    created_at   TIMESTAMP DEFAULT CURRENT_TIMESTAMP
) ENGINE=InnoDB;

-- ============================================================
-- SUBSCRIPTIONS
-- ============================================================
CREATE TABLE IF NOT EXISTS subscriptions (
    id          INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
    company_id  INT UNSIGNED NOT NULL,
    plan_id     INT UNSIGNED NOT NULL,
    status      ENUM('trial','active','past_due','cancelled','expired') DEFAULT 'trial',
    started_at  DATE NOT NULL,
    expires_at  DATE NOT NULL,
    trial_ends  DATE DEFAULT NULL,
    paypal_sub_id VARCHAR(100) DEFAULT NULL,
    created_at  TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (company_id) REFERENCES companies(id) ON DELETE CASCADE,
    FOREIGN KEY (plan_id) REFERENCES plans(id)
) ENGINE=InnoDB;

-- ============================================================
-- CLIENTS
-- ============================================================
CREATE TABLE IF NOT EXISTS clients (
    id          INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
    company_id  INT UNSIGNED NOT NULL,
    name        VARCHAR(191) NOT NULL,
    email       VARCHAR(191) NOT NULL,
    phone       VARCHAR(20)  DEFAULT NULL,
    address     TEXT,
    city        VARCHAR(100),
    country     VARCHAR(100),
    gst_number  VARCHAR(50)  DEFAULT NULL,
    notes       TEXT,
    created_at  TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (company_id) REFERENCES companies(id) ON DELETE CASCADE
) ENGINE=InnoDB;

-- ============================================================
-- PRODUCTS / SERVICES
-- ============================================================
CREATE TABLE IF NOT EXISTS products (
    id          INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
    company_id  INT UNSIGNED NOT NULL,
    name        VARCHAR(191) NOT NULL,
    description TEXT,
    unit_price  DECIMAL(10,2) NOT NULL DEFAULT 0.00,
    unit        VARCHAR(50)  DEFAULT 'unit',
    tax_rate    DECIMAL(5,2) DEFAULT 0.00,
    is_active   TINYINT(1) DEFAULT 1,
    created_at  TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (company_id) REFERENCES companies(id) ON DELETE CASCADE
) ENGINE=InnoDB;

-- ============================================================
-- OFFERS / DISCOUNTS (Admin Managed)
-- ============================================================
CREATE TABLE IF NOT EXISTS offers (
    id              INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
    title           VARCHAR(191) NOT NULL,
    code            VARCHAR(50)  NOT NULL UNIQUE,
    description     TEXT,
    discount_type   ENUM('percentage','fixed') DEFAULT 'percentage',
    discount_value  DECIMAL(10,2) NOT NULL,
    min_amount      DECIMAL(10,2) DEFAULT 0.00,
    max_uses        INT UNSIGNED DEFAULT NULL COMMENT 'NULL = unlimited',
    used_count      INT UNSIGNED DEFAULT 0,
    valid_from      DATE NOT NULL,
    valid_until     DATE NOT NULL,
    applicable_plan INT UNSIGNED DEFAULT NULL COMMENT 'NULL = all plans',
    banner_image    VARCHAR(255) DEFAULT NULL,
    is_active       TINYINT(1) DEFAULT 1,
    created_by      INT UNSIGNED NOT NULL COMMENT 'Admin user ID',
    created_at      TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at      TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    FOREIGN KEY (created_by) REFERENCES users(id)
) ENGINE=InnoDB;

-- ============================================================
-- INVOICES
-- ============================================================
CREATE TABLE IF NOT EXISTS invoices (
    id              INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
    invoice_number  VARCHAR(50) NOT NULL UNIQUE,
    company_id      INT UNSIGNED NOT NULL,
    client_id       INT UNSIGNED NOT NULL,
    offer_id        INT UNSIGNED DEFAULT NULL,
    status          ENUM('draft','sent','paid','overdue','cancelled','refunded') DEFAULT 'draft',
    issue_date      DATE NOT NULL,
    due_date        DATE NOT NULL,
    subtotal        DECIMAL(12,2) NOT NULL DEFAULT 0.00,
    tax_amount      DECIMAL(12,2) NOT NULL DEFAULT 0.00,
    discount_amount DECIMAL(12,2) NOT NULL DEFAULT 0.00,
    total           DECIMAL(12,2) NOT NULL DEFAULT 0.00,
    currency        CHAR(3) DEFAULT 'USD',
    notes           TEXT,
    terms           TEXT,
    paid_at         TIMESTAMP NULL,
    created_at      TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at      TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    FOREIGN KEY (company_id) REFERENCES companies(id) ON DELETE CASCADE,
    FOREIGN KEY (client_id)  REFERENCES clients(id),
    FOREIGN KEY (offer_id)   REFERENCES offers(id)
) ENGINE=InnoDB;

-- ============================================================
-- INVOICE LINE ITEMS
-- ============================================================
CREATE TABLE IF NOT EXISTS invoice_items (
    id          INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
    invoice_id  INT UNSIGNED NOT NULL,
    product_id  INT UNSIGNED DEFAULT NULL,
    description VARCHAR(255) NOT NULL,
    quantity    DECIMAL(10,2) NOT NULL DEFAULT 1,
    unit_price  DECIMAL(10,2) NOT NULL,
    tax_rate    DECIMAL(5,2) DEFAULT 0.00,
    total       DECIMAL(12,2) NOT NULL,
    FOREIGN KEY (invoice_id) REFERENCES invoices(id) ON DELETE CASCADE,
    FOREIGN KEY (product_id) REFERENCES products(id) ON DELETE SET NULL
) ENGINE=InnoDB;

-- ============================================================
-- PAYMENTS
-- ============================================================
CREATE TABLE IF NOT EXISTS payments (
    id              INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
    invoice_id      INT UNSIGNED NOT NULL,
    amount          DECIMAL(12,2) NOT NULL,
    currency        CHAR(3) DEFAULT 'USD',
    method          ENUM('paypal','bank_transfer','cash','other') DEFAULT 'paypal',
    status          ENUM('pending','completed','failed','refunded') DEFAULT 'pending',
    paypal_order_id VARCHAR(100) DEFAULT NULL,
    paypal_capture_id VARCHAR(100) DEFAULT NULL,
    transaction_ref VARCHAR(191) DEFAULT NULL,
    gateway_response JSON DEFAULT NULL,
    paid_at         TIMESTAMP NULL,
    created_at      TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (invoice_id) REFERENCES invoices(id) ON DELETE CASCADE
) ENGINE=InnoDB;

-- ============================================================
-- UPI BANK ACCOUNTS & TRANSACTIONS
-- ============================================================
CREATE TABLE IF NOT EXISTS upi_accounts (
    id             INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
    user_id        INT UNSIGNED DEFAULT 1,
    bank_name      VARCHAR(100) NOT NULL,
    account_number VARCHAR(50) NOT NULL,
    ifsc_code      VARCHAR(20) NOT NULL,
    account_holder VARCHAR(100) NOT NULL,
    upi_id         VARCHAR(100) NOT NULL UNIQUE,
    upi_pin_hash   VARCHAR(255) NOT NULL,
    balance        DECIMAL(12,2) NOT NULL DEFAULT 25000.00,
    is_primary     TINYINT(1) DEFAULT 1,
    created_at     TIMESTAMP DEFAULT CURRENT_TIMESTAMP
) ENGINE=InnoDB;

CREATE TABLE IF NOT EXISTS upi_transactions (
    id              INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
    sender_upi_id   VARCHAR(100) NOT NULL,
    receiver_upi_id VARCHAR(100) NOT NULL,
    sender_name     VARCHAR(100) DEFAULT 'User',
    receiver_name   VARCHAR(100) DEFAULT 'User',
    amount          DECIMAL(12,2) NOT NULL,
    txn_ref         VARCHAR(64) NOT NULL UNIQUE,
    status          ENUM('SUCCESS', 'PENDING', 'FAILED') DEFAULT 'SUCCESS',
    note            VARCHAR(255) DEFAULT 'UPI Transfer',
    created_at      TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    INDEX idx_sender (sender_upi_id),
    INDEX idx_receiver (receiver_upi_id)
) ENGINE=InnoDB;

-- ============================================================
-- NOTIFICATIONS
-- ============================================================
CREATE TABLE IF NOT EXISTS notifications (
    id          INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
    user_id     INT UNSIGNED NOT NULL,
    type        VARCHAR(50) NOT NULL,
    title       VARCHAR(191) NOT NULL,
    message     TEXT,
    is_read     TINYINT(1) DEFAULT 0,
    created_at  TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
) ENGINE=InnoDB;

-- ============================================================
-- ACTIVITY LOG
-- ============================================================
CREATE TABLE IF NOT EXISTS activity_logs (
    id          INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
    user_id     INT UNSIGNED DEFAULT NULL,
    action      VARCHAR(100) NOT NULL,
    entity_type VARCHAR(50)  DEFAULT NULL,
    entity_id   INT UNSIGNED DEFAULT NULL,
    ip_address  VARCHAR(45)  DEFAULT NULL,
    user_agent  VARCHAR(255) DEFAULT NULL,
    created_at  TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE SET NULL
) ENGINE=InnoDB;

-- ============================================================
-- CHAT MESSAGES  (support widget)
-- ============================================================
CREATE TABLE IF NOT EXISTS chat_messages (
    id          INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
    session_id  VARCHAR(64) NOT NULL,
    sender      ENUM('bot','customer') NOT NULL,
    message     TEXT NOT NULL,
    created_at  TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    INDEX idx_session (session_id),
    INDEX idx_created (created_at)
) ENGINE=InnoDB;


-- ============================================================
-- SEED DATA
-- ============================================================

-- Default Admin
INSERT INTO users (name, email, password_hash, role, status, email_verified) VALUES
('DobbypPay Admin', 'admin@DobbypPay.com', '$2y$12$TempHashPleaseChange', 'admin', 'active', 1);

-- Default Plans
INSERT INTO plans (name, slug, description, price, billing_cycle, features, max_invoices, max_clients) VALUES
('Starter',    'starter',    'Perfect for freelancers',     9.99,  'monthly', '["5 Clients","50 Invoices","Email Support","PayPal Integration"]',      50,   5),
('Growth',     'growth',     'Great for small agencies',    29.99, 'monthly', '["25 Clients","500 Invoices","Priority Support","Offers & Discounts"]',  500,  25),
('Enterprise', 'enterprise', 'Full-scale SaaS billing',    79.99, 'monthly', '["Unlimited Clients","Unlimited Invoices","24/7 Support","White Label"]', 9999, 9999);

-- System Settings
INSERT INTO system_settings (setting_key, setting_value, category) VALUES
('site_name', 'DobbypPay', 'general'),
('support_email', 'support@dobbhypay.com', 'general'),
('currency', 'INR', 'general'),
('timezone', 'Asia/Kolkata', 'general'),
('ai_bot_enabled', '1', 'chatbot'),
('ai_bot_greeting', 'Hello! Welcome to DobbhyPay support. How can I assist you with your invoices or payments today?', 'chatbot')
ON DUPLICATE KEY UPDATE setting_value = VALUES(setting_value);

-- Sample Offers
INSERT INTO offers (title, code, description, discount_type, discount_value, min_amount, max_uses, valid_from, valid_until, is_active, created_by) VALUES
('Launch Special',  'LAUNCH50', '50% off on first payment',        'percentage', 50.00, 0,     500, '2026-01-01', '2026-12-31', 1, 1),
('Annual Discount', 'ANNUAL20', 'Save 20% on any annual plan',     'percentage', 20.00, 50,    NULL,'2026-01-01', '2026-12-31', 1, 1),
('Flat ₹500 Off',   'FLAT500',  'Flat $5 off on Growth plan',      'fixed',       5.00, 25,    200, '2026-09-01', '2026-09-30', 1, 1);
