const express = require('express');
const bcrypt = require('bcryptjs');
const db = require('../db');
const config = require('../config');
const { signToken, requireAuth } = require('../middleware/auth');
const { createAuthToken, consumeAuthToken } = require('../lib/tokens');
const { sendMail } = require('../lib/mailer');

const DUMMY_HASH = bcrypt.hashSync('not-a-real-password', 10);

function normalizeEmail(email) {
  return typeof email === 'string' ? email.trim().toLowerCase() : '';
}

function isValidEmail(email) {
  return email.length <= 254 && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email);
}

// 8-72 chars (bcrypt ignores anything past 72 bytes), at least one letter and one number.
function passwordProblem(password) {
  if (typeof password !== 'string' || password.length < 8) {
    return 'Password must be at least 8 characters.';
  }
  if (Buffer.byteLength(password) > 72) return 'Password must be 72 bytes or fewer.';
  if (!/[A-Za-z]/.test(password) || !/\d/.test(password)) {
    return 'Password must include at least one letter and one number.';
  }
  return null;
}

async function sendVerificationEmail(user) {
  const token = createAuthToken(user.id, 'verify', 60 * 24);
  await sendMail({
    to: user.email,
    subject: 'Verify your Resume Reviewer email',
    text: `Welcome to Resume Reviewer.\n\nVerify your email: ${config.clientUrl}/?verify=${token}\n\nThis link works for 24 hours. If you did not create an account, ignore this email.`,
  });
}

function sessionPayload(user) {
  return {
    token: signToken(user),
    email: user.email,
    emailVerified: Boolean(user.email_verified),
  };
}

function createAuthRouter({ limiters }) {
  const router = express.Router();

  router.post('/register', limiters.auth, async (req, res, next) => {
    try {
      const email = normalizeEmail(req.body.email);
      const { password } = req.body;

      if (!isValidEmail(email)) {
        return res.status(400).json({ error: 'Enter a valid email address.' });
      }
      const problem = passwordProblem(password);
      if (problem) return res.status(400).json({ error: problem });

      if (db.prepare('SELECT id FROM users WHERE email = ?').get(email)) {
        return res.status(409).json({ error: 'An account with that email already exists.' });
      }

      const passwordHash = await bcrypt.hash(password, 10);
      const info = db
        .prepare('INSERT INTO users (email, password_hash) VALUES (?, ?)')
        .run(email, passwordHash);
      const user = db.prepare('SELECT * FROM users WHERE id = ?').get(info.lastInsertRowid);

      sendVerificationEmail(user).catch((e) => console.error('[mail] verify failed:', e.message));

      res.status(201).json(sessionPayload(user));
    } catch (err) {
      next(err);
    }
  });

  router.post('/login', limiters.auth, async (req, res, next) => {
    try {
      const email = normalizeEmail(req.body.email);
      const user = db.prepare('SELECT * FROM users WHERE email = ?').get(email);

      // Always run bcrypt so response time does not reveal whether the email exists.
      const valid = await bcrypt.compare(
        typeof req.body.password === 'string' ? req.body.password : '',
        user ? user.password_hash : DUMMY_HASH
      );
      if (!user || !valid) {
        return res.status(401).json({ error: 'That email or password is incorrect.' });
      }
      res.json(sessionPayload(user));
    } catch (err) {
      next(err);
    }
  });

  router.get('/me', requireAuth, (req, res) => {
    res.json({ email: req.user.email, emailVerified: Boolean(req.user.email_verified) });
  });

  router.post('/verify-email', limiters.auth, (req, res) => {
    const row = consumeAuthToken(req.body.token, 'verify');
    if (!row) {
      return res.status(400).json({ error: 'That verification link is invalid or has expired.' });
    }
    db.prepare('UPDATE users SET email_verified = 1 WHERE id = ?').run(row.user_id);
    res.json({ ok: true });
  });

  router.post('/resend-verification', limiters.auth, requireAuth, async (req, res, next) => {
    try {
      if (req.user.email_verified) return res.json({ ok: true });
      await sendVerificationEmail(req.user);
      res.json({ ok: true });
    } catch (err) {
      next(err);
    }
  });

  // Always answers the same way so it cannot be used to discover registered emails.
  router.post('/forgot-password', limiters.auth, async (req, res, next) => {
    try {
      const email = normalizeEmail(req.body.email);
      const user = email && db.prepare('SELECT * FROM users WHERE email = ?').get(email);
      if (user) {
        const token = createAuthToken(user.id, 'reset', 60);
        sendMail({
          to: user.email,
          subject: 'Reset your Resume Reviewer password',
          text: `Reset your password: ${config.clientUrl}/?reset=${token}\n\nThis link works for 1 hour. If you did not ask for this, ignore this email.`,
        }).catch((e) => console.error('[mail] reset failed:', e.message));
      }
      res.json({ ok: true });
    } catch (err) {
      next(err);
    }
  });

  router.post('/reset-password', limiters.auth, async (req, res, next) => {
    try {
      const problem = passwordProblem(req.body.password);
      if (problem) return res.status(400).json({ error: problem });

      const row = consumeAuthToken(req.body.token, 'reset');
      if (!row) {
        return res.status(400).json({ error: 'That reset link is invalid or has expired.' });
      }
      const hashed = await bcrypt.hash(req.body.password, 10);
      // Bumping token_version signs out every existing session.
      db.prepare(
        'UPDATE users SET password_hash = ?, token_version = token_version + 1, email_verified = 1 WHERE id = ?'
      ).run(hashed, row.user_id);
      res.json({ ok: true });
    } catch (err) {
      next(err);
    }
  });

  router.post('/change-password', limiters.auth, requireAuth, async (req, res, next) => {
    try {
      const { currentPassword, newPassword } = req.body;
      const user = db.prepare('SELECT * FROM users WHERE id = ?').get(req.userId);
      const ok = await bcrypt.compare(
        typeof currentPassword === 'string' ? currentPassword : '',
        user.password_hash
      );
      if (!ok) return res.status(401).json({ error: 'Your current password is incorrect.' });

      const problem = passwordProblem(newPassword);
      if (problem) return res.status(400).json({ error: problem });

      const hashed = await bcrypt.hash(newPassword, 10);
      db.prepare('UPDATE users SET password_hash = ?, token_version = token_version + 1 WHERE id = ?').run(
        hashed,
        user.id
      );
      const fresh = db.prepare('SELECT * FROM users WHERE id = ?').get(user.id);
      res.json(sessionPayload(fresh)); // new token so this device stays signed in
    } catch (err) {
      next(err);
    }
  });

  router.delete('/account', limiters.auth, requireAuth, async (req, res, next) => {
    try {
      const user = db.prepare('SELECT * FROM users WHERE id = ?').get(req.userId);
      const ok = await bcrypt.compare(
        typeof req.body.password === 'string' ? req.body.password : '',
        user.password_hash
      );
      if (!ok) return res.status(401).json({ error: 'Password is incorrect.' });

      db.transaction(() => {
        db.prepare('DELETE FROM reviews WHERE user_id = ?').run(user.id);
        db.prepare('DELETE FROM auth_tokens WHERE user_id = ?').run(user.id);
        db.prepare('DELETE FROM users WHERE id = ?').run(user.id);
      })();
      res.json({ ok: true });
    } catch (err) {
      next(err);
    }
  });

  // Download everything stored about the signed-in user.
  router.get('/export', requireAuth, (req, res) => {
    const reviews = db.prepare('SELECT * FROM reviews WHERE user_id = ? ORDER BY id').all(req.userId);
    res.setHeader('Content-Disposition', 'attachment; filename="resume-reviewer-data.json"');
    res.json({
      account: { email: req.user.email, emailVerified: Boolean(req.user.email_verified) },
      reviews: reviews.map((r) => ({
        id: r.id,
        filename: r.filename,
        createdAt: r.created_at,
        resumeText: r.resume_text,
        jobDescription: r.job_description,
        result: r.result_json ? JSON.parse(r.result_json) : null,
        coverLetter: r.cover_letter,
        interviewQuestions: r.interview_questions_json ? JSON.parse(r.interview_questions_json) : null,
      })),
    });
  });

  return router;
}

module.exports = { createAuthRouter, passwordProblem, normalizeEmail };
