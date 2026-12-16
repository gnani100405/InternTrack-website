const nodemailer = require('nodemailer');

function getConfig() {
  const port = Number(process.env.SMTP_PORT);
  const user = process.env.SMTP_USER;
  const password = process.env.SMTP_PASS;
  const secure = (process.env.SMTP_SECURE || '').toLowerCase();
  if (
    !process.env.SMTP_HOST ||
    !Number.isInteger(port) ||
    port < 1 ||
    port > 65535 ||
    !process.env.MAIL_FROM ||
    Boolean(user) !== Boolean(password) ||
    (secure && !['true', 'false'].includes(secure))
  ) {
    return null;
  }

  const useImplicitTls = secure ? secure === 'true' : port === 465;
  return {
    host: process.env.SMTP_HOST,
    port,
    secure: useImplicitTls,
    requireTLS: !useImplicitTls,
    auth: user ? { user, pass: password } : undefined,
  };
}

function isConfigured() {
  return Boolean(getConfig());
}

async function sendPasswordResetEmail(email, token) {
  const config = getConfig();
  if (!config) throw Object.assign(new Error('SMTP is not configured'), { code: 'SMTP_NOT_CONFIGURED' });

  const resetUrl = new URL('/reset-password', process.env.CLIENT_ORIGIN || 'http://localhost:5173');
  resetUrl.searchParams.set('token', token);
  const transporter = nodemailer.createTransport(config);
  await transporter.sendMail({
    from: process.env.MAIL_FROM,
    to: email,
    subject: 'Reset your InternTrack password',
    text: `Use this link within one hour to reset your InternTrack password:\n\n${resetUrl.toString()}\n\nIf you did not request this, you can ignore this email.`,
  });
}

module.exports = { isConfigured, sendPasswordResetEmail };
