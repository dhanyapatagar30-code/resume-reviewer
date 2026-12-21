const Database = require('better-sqlite3');
const path = require('path');
const fs = require('fs');

const { resolveDbPath } = require('./lib/dbPath');

const dbPath = resolveDbPath({ dirname: path.join(__dirname, 'lib') });
if (dbPath !== ':memory:') fs.mkdirSync(path.dirname(dbPath), { recursive: true });

const db = new Database(dbPath);
db.pragma('journal_mode = WAL');
db.pragma('foreign_keys = ON');

db.exec(`
  CREATE TABLE IF NOT EXISTS users (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    email TEXT UNIQUE NOT NULL,
    password_hash TEXT NOT NULL,
    created_at TEXT DEFAULT CURRENT_TIMESTAMP
  );

  CREATE TABLE IF NOT EXISTS reviews (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    user_id INTEGER NOT NULL,
    filename TEXT,
    resume_text TEXT,
    job_description TEXT,
    ats_score INTEGER,
    match_score INTEGER,
    result_json TEXT,
    cover_letter TEXT,
    interview_questions_json TEXT,
    created_at TEXT DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
  );
`);

// ---- Lightweight migrations (safe to run on databases from older versions) ----
function hasColumn(table, column) {
  return db.prepare(`PRAGMA table_info(${table})`).all().some((c) => c.name === column);
}

if (!hasColumn('users', 'email_verified')) {
  db.exec('ALTER TABLE users ADD COLUMN email_verified INTEGER NOT NULL DEFAULT 0');
}
if (!hasColumn('users', 'token_version')) {
  // Bumped on password change/reset so old JWTs stop working.
  db.exec('ALTER TABLE users ADD COLUMN token_version INTEGER NOT NULL DEFAULT 0');
}

db.exec(`
  CREATE TABLE IF NOT EXISTS auth_tokens (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    user_id INTEGER NOT NULL,
    type TEXT NOT NULL CHECK (type IN ('verify', 'reset')),
    token_hash TEXT NOT NULL UNIQUE,
    expires_at TEXT NOT NULL,
    used_at TEXT,
    created_at TEXT DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
  );
  CREATE INDEX IF NOT EXISTS idx_reviews_user ON reviews (user_id, id DESC);
  CREATE INDEX IF NOT EXISTS idx_tokens_user ON auth_tokens (user_id, type);
`);

// Older versions stored emails as typed; make them case-insensitive unique.
// OR IGNORE leaves any pre-existing case-duplicates untouched instead of crashing.
db.exec('UPDATE OR IGNORE users SET email = lower(trim(email)) WHERE email != lower(trim(email))');

module.exports = db;
