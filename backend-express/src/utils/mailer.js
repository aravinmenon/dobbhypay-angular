const nodemailer = require('nodemailer');

let transporter = null;

function getTransporter() {
  if (transporter) return transporter;
  const host = process.env.SMTP_HOST;
  const user = process.env.SMTP_USER;
  const pass = process.env.SMTP_PASS;
  if (!host || !user || !pass) return null;

  const port = Number(process.env.SMTP_PORT || 587);
  transporter = nodemailer.createTransport({
    host,
    port,
    secure: port === 465,
    auth: { user, pass },
  });
  return transporter;
}

async function sendMail({ to, subject, text, html }) {
  if (!to) return { sent: false, reason: 'Missing recipient email' };
  const tx = getTransporter();
  if (!tx) return { sent: false, reason: 'SMTP not configured' };

  try {
    const from = process.env.SMTP_FROM || `DobbyPay <${process.env.SMTP_USER}>`;
    await tx.sendMail({ from, to, subject, text, html });
    return { sent: true };
  } catch (err) {
    console.warn('Email send failed:', err.message);
    return { sent: false, reason: err.message };
  }
}

module.exports = { sendMail };
