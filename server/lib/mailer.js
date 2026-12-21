const nodemailer = require('nodemailer');
const { isTest } = require('../config');

// In tests, emails are captured here instead of sent.
const outbox = [];
let transport = null;

function getTransport() {
  if (!process.env.SMTP_HOST) return null;
  if (!transport) {
    transport = nodemailer.createTransport({
      host: process.env.SMTP_HOST,
      port: parseInt(process.env.SMTP_PORT || '587', 10),
      secure: process.env.SMTP_SECURE === 'true',
      auth: process.env.SMTP_USER
        ? { user: process.env.SMTP_USER, pass: process.env.SMTP_PASS }
        : undefined,
    });
  }
  return transport;
}

async function sendMail({ to, subject, text }) {
  if (isTest) {
    outbox.push({ to, subject, text });
    return;
  }
  const t = getTransport();
  if (!t) {
    // No SMTP configured: print the email so local development still works.
    console.log(`\n[mail:dev] To: ${to}\nSubject: ${subject}\n${text}\n`);
    return;
  }
  await t.sendMail({
    from: process.env.MAIL_FROM || 'Resume Reviewer <no-reply@resume-reviewer.local>',
    to,
    subject,
    text,
  });
}

module.exports = { sendMail, outbox };
