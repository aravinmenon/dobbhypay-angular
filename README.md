# DobbypPay 🚀⚡

**The Ultimate Billing & Payment Platform for SaaS Companies**

> Black + Orange | PHP Backend | MySQL | PayPal Integration | Admin Panel

---

## 📁 Project Structure

```
DobbypPay/
├── frontend/                    ← Web Application
│   ├── index.html               ← Landing Page (Hero, Features, Offers, Pricing)
│   ├── dashboard.html           ← User Dashboard (build on top)
│   ├── billing.html             ← Invoice/Billing view
│   ├── css/style.css            ← Full Design System (Black+Orange theme)
│   └── js/main.js               ← Auth, animations, coupon validation
│
├── backend/
│   ├── config/
│   │   └── database.php         ← DB connection + constants (PayPal, JWT, SMTP)
│   │
│   ├── helpers/
│   │   └── api_helper.php       ← JWT auth, CORS, response helpers, logging
│   │
│   ├── api/                     ← REST API Endpoints
│   │   ├── auth.php             ← POST login/register, GET me
│   │   ├── invoices.php         ← Full invoice CRUD + email send
│   │   ├── payments.php         ← PayPal create-order + capture
│   │   ├── offers.php           ← Offer CRUD (admin) + coupon validation (public)
│   │   └── clients.php          ← Client CRUD
│   │
│   └── admin/                   ← PHP Admin Panel
│       ├── login.php            ← Secure admin login
│       ├── index.php            ← Dashboard (stats, recent invoices/payments)
│       ├── offers.php           ← Full offer management (create/toggle/delete)
│       └── logout.php           ← Session destroy
│
├── sql/
│   └── schema.sql               ← Complete MySQL schema + seed data
│
└── README.md                    ← This file
```

---

## 🚀 Quick Setup

### 1. Requirements
- PHP 8.1+
- MySQL 5.7+ / MariaDB 10.3+
- Apache / Nginx with mod_rewrite
- (Optional) Composer for PHPMailer

### 2. Database Setup
```sql
-- Import the schema
mysql -u root -p < sql/schema.sql
```

### 3. Configure
Edit `backend/config/database.php`:
```php
define('DB_HOST', 'localhost');
define('DB_NAME', 'DobbypPay');
define('DB_USER', 'your_db_user');
define('DB_PASS', 'your_db_password');

// PayPal
define('PAYPAL_CLIENT_ID',     'YOUR_PAYPAL_CLIENT_ID');
define('PAYPAL_CLIENT_SECRET', 'YOUR_PAYPAL_CLIENT_SECRET');
define('PAYPAL_MODE',          'sandbox'); // → 'live' in production

// Your site URL
define('APP_URL', 'https://yourdomain.com/DobbypPay');

// Change this secret!
define('JWT_SECRET', 'your_super_secret_key_here');
```

### 4. Admin Password Setup
```sql
UPDATE users 
SET password_hash = '$2y$12$...' -- Generate with: password_hash('yourpassword', PASSWORD_BCRYPT, ['cost' => 12])
WHERE email = 'admin@DobbypPay.com';
```

Or run this PHP snippet once:
```php
<?php
echo password_hash('YourAdminPassword123!', PASSWORD_BCRYPT, ['cost' => 12]);
```

### 5. Access
| URL | Purpose |
|-----|---------|
| `/frontend/index.html` | Landing page |
| `/frontend/dashboard.html` | User dashboard |
| `/backend/admin/login.php` | Admin panel |
| `/backend/api/auth.php?action=login` | API login |

---

## 🔐 Admin Credentials (Default)
- **Email:** `admin@DobbypPay.com`
- **Password:** *Set via SQL above*

---

## 📡 API Reference

### Authentication
```
POST /backend/api/auth.php?action=register
POST /backend/api/auth.php?action=login
GET  /backend/api/auth.php?action=me
```

### Invoices (JWT Required)
```
GET    /backend/api/invoices.php          List invoices
POST   /backend/api/invoices.php          Create invoice
GET    /backend/api/invoices.php?id=X     Get invoice
PUT    /backend/api/invoices.php?id=X     Update/mark paid
DELETE /backend/api/invoices.php?id=X     Delete invoice
POST   /backend/api/invoices.php?action=send  Send by email
```

### Payments (PayPal)
```
POST /backend/api/payments.php?action=create-order   Create PayPal order
POST /backend/api/payments.php?action=capture-order  Capture payment
GET  /backend/api/payments.php?invoice_id=X          Payment history
```

### Offers
```
GET  /backend/api/offers.php              List active offers (public)
POST /backend/api/offers.php?action=validate  Validate coupon code (public)
POST /backend/api/offers.php              Create offer (Admin JWT)
PUT  /backend/api/offers.php?id=X         Update offer (Admin JWT)
DELETE /backend/api/offers.php?id=X       Delete offer (Admin JWT)
```

### Clients (JWT Required)
```
GET    /backend/api/clients.php          List clients
POST   /backend/api/clients.php          Create client
PUT    /backend/api/clients.php?id=X     Update client
DELETE /backend/api/clients.php?id=X     Delete client
```

---

## 🎨 Branding

- **Colors:** Black `#080808` + Orange `#FF6B00`
- **Font:** Inter (Google Fonts)
- **Icon:** Lightning bolt ⚡ in orange
- **Tagline:** *Fast. Secure. Smart Billing.*

---

## 🗄️ Database Tables

| Table | Purpose |
|-------|---------|
| `users` | All users (admin, company owners, clients) |
| `companies` | Business profiles |
| `plans` | Subscription plans (Starter/Growth/Enterprise) |
| `subscriptions` | Company → Plan subscriptions |
| `clients` | Billing clients per company |
| `products` | Products/services catalog |
| `offers` | Discount codes and campaigns |
| `invoices` | Invoice records |
| `invoice_items` | Line items per invoice |
| `payments` | Payment transactions (PayPal) |
| `notifications` | In-app notifications |
| `activity_logs` | Audit trail |

---

## 🔒 Security Features

- ✅ JWT authentication (HS256)
- ✅ bcrypt password hashing (cost 12)
- ✅ PDO prepared statements (SQL injection prevention)
- ✅ CORS headers
- ✅ Role-based access control (admin/company/client)
- ✅ Activity logging
- ✅ Session-based admin panel auth

---

## 📱 Marketing Assets

All generated assets are in the project artifacts:
- **Logo** — Black+Orange, lightning bolt D icon
- **Banner** — Hero promotional banner (16:9)
- **Instagram Reel** — 9:16 offer promotion graphic
- **Brochure** — 3:4 feature + pricing overview

---

## 💰 Pricing Plans (Seeded)

| Plan | Price | Clients | Invoices |
|------|-------|---------|---------|
| Starter | $9.99/mo | 5 | 50 |
| Growth | $29.99/mo | 25 | 500 |
| Enterprise | $79.99/mo | Unlimited | Unlimited |

---

## 🎟️ Sample Offer Codes (Seeded)

| Code | Discount | Expiry |
|------|----------|--------|
| `LAUNCH50` | 50% off | Dec 31, 2026 |
| `ANNUAL20` | 20% off | Dec 31, 2026 |
| `FLAT500` | $5 off | Sep 30, 2026 |

---

*Made with ⚡ by DobbypPay Team | © 2026*
