const jwt = require('jsonwebtoken');
const db = require('../db');

function requireAuth(req, res, next) {
  const header = req.headers.authorization || '';
  const token = header.startsWith('Bearer ') ? header.slice(7) : null;

  if (!token) {
    return res.status(401).json({ error: 'You need to sign in to do that.' });
  }

  let payload;
  try {
    payload = jwt.verify(token, process.env.JWT_SECRET);
  } catch {
    return res.status(401).json({ error: 'Your session expired. Sign in again.' });
  }

  // Check the account still exists and the password has not changed since this token was issued.
  const user = db
    .prepare('SELECT id, email, email_verified, token_version FROM users WHERE id = ?')
    .get(payload.userId);
  if (!user || (payload.tv ?? 0) !== user.token_version) {
    return res.status(401).json({ error: 'Your session expired. Sign in again.' });
  }

  req.userId = user.id;
  req.user = user;
  next();
}

function signToken(user) {
  return jwt.sign({ userId: user.id, tv: user.token_version ?? 0 }, process.env.JWT_SECRET, {
    expiresIn: '7d',
  });
}

module.exports = { requireAuth, signToken };
