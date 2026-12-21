const crypto = require('crypto');
const db = require('../db');

function hash(token) {
  return crypto.createHash('sha256').update(token).digest('hex');
}

// Returns the raw token (sent by email). Only its hash is stored.
function createAuthToken(userId, type, ttlMinutes) {
  const raw = crypto.randomBytes(32).toString('hex');
  const expires = new Date(Date.now() + ttlMinutes * 60 * 1000)
    .toISOString()
    .replace('T', ' ')
    .slice(0, 19);
  db.prepare('DELETE FROM auth_tokens WHERE user_id = ? AND type = ?').run(userId, type);
  db.prepare(
    'INSERT INTO auth_tokens (user_id, type, token_hash, expires_at) VALUES (?, ?, ?, ?)'
  ).run(userId, type, hash(raw), expires);
  return raw;
}

// Marks the token used and returns its row, or null if invalid/expired/used.
function consumeAuthToken(raw, type) {
  if (typeof raw !== 'string' || raw.length < 20) return null;
  const row = db
    .prepare(
      `SELECT * FROM auth_tokens
       WHERE token_hash = ? AND type = ? AND used_at IS NULL AND expires_at > datetime('now')`
    )
    .get(hash(raw), type);
  if (!row) return null;
  db.prepare("UPDATE auth_tokens SET used_at = datetime('now') WHERE id = ?").run(row.id);
  return row;
}

module.exports = { createAuthToken, consumeAuthToken };
