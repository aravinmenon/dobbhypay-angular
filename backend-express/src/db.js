const mysql = require('mysql2/promise');

const useSsl = String(process.env.DB_SSL || '').toLowerCase() === 'true';

const pool = mysql.createPool({
  host: process.env.DB_HOST || process.env.MYSQL_ADDON_HOST || '127.0.0.1',
  port: Number(process.env.DB_PORT || process.env.MYSQL_ADDON_PORT || 3306),
  user: process.env.DB_USER || process.env.MYSQL_ADDON_USER || 'root',
  password: process.env.DB_PASS || process.env.MYSQL_ADDON_PASSWORD || '',
  database: process.env.DB_NAME || process.env.MYSQL_ADDON_DB || 'dobbyppay',
  charset: process.env.DB_CHARSET || 'utf8mb4',
  ssl: useSsl ? { rejectUnauthorized: false } : undefined,
  waitForConnections: true,
  connectionLimit: 5,
  connectTimeout: 10000,
});

module.exports = pool;
