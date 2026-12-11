require('dotenv').config();
const path = require('path');
const fs = require('fs');
const express = require('express');
const cors = require('cors');
const helmet = require('helmet');
const rateLimit = require('express-rate-limit');
const pool = require('./db');

const authRoutes = require('./routes/auth');
const invoiceRoutes = require('./routes/invoices');
const clientRoutes = require('./routes/clients');
const offerRoutes = require('./routes/offers');
const upiRoutes = require('./routes/upi');
const publicRoutes = require('./routes/public');
const adminRoutes = require('./routes/admin');
const subscriptionRoutes = require('./routes/subscriptions');
const developerRoutes = require('./routes/developer');
const { ensureAdminSchemaAndUsers } = require('./utils/seedAdmins');

const app = express();
const PORT = Number(process.env.PORT || 5001);

app.set('trust proxy', 1);
app.use(helmet({ contentSecurityPolicy: false, crossOriginEmbedderPolicy: false }));
app.use(cors());
app.use(express.json());

const authLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 25,
  standardHeaders: true,
  legacyHeaders: false,
  message: { error: 'Too many authentication attempts. Please try again in 15 minutes.' },
});
app.use('/api/auth/login', authLimiter);
app.use('/api/auth/register', authLimiter);

// Health check
app.get('/api/health', async (_req, res) => {
  let dbConnected = false;
  try {
    await pool.query('SELECT 1');
    dbConnected = true;
  } catch {
    dbConnected = false;
  }
  res.json({ status: 'ok', service: 'DobbyPay Express API', mysql: dbConnected ? 'connected' : 'offline' });
});

// API Routes
app.use('/api/auth', authRoutes);
app.use('/api/invoices', invoiceRoutes);
app.use('/api/clients', clientRoutes);
app.use('/api/offers', offerRoutes);
app.use('/api/upi', upiRoutes);
app.use('/api/admin', adminRoutes);
app.use('/api/subscriptions', subscriptionRoutes);
app.use('/api/developer', developerRoutes);
app.use('/api', publicRoutes);

// Serve built Angular frontend in production (Render Web Service)
const angularDist = path.join(__dirname, '../../frontend-angular/dist/frontend-angular/browser');
if (fs.existsSync(angularDist)) {
  app.use(express.static(angularDist));
  app.get('*', (req, res, next) => {
    if (req.path.startsWith('/api')) return next();
    return res.sendFile(path.join(angularDist, 'index.html'));
  });
}

app.listen(PORT, '0.0.0.0', () => {
  console.log(`DobbyPay Express API running on port ${PORT}`);
  ensureAdminSchemaAndUsers();
});
