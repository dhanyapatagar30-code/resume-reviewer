const test = require('node:test');
const assert = require('node:assert/strict');
const { execFileSync } = require('node:child_process');
const Database = require('better-sqlite3');
const os = require('node:os');
const path = require('node:path');
const fs = require('node:fs');

test('a database created by the v2 app upgrades without losing data', () => {
  const file = path.join(fs.mkdtempSync(path.join(os.tmpdir(), 'rr-')), 'old.db');
  const old = new Database(file);
  old.exec(`
    CREATE TABLE users (id INTEGER PRIMARY KEY AUTOINCREMENT, email TEXT UNIQUE NOT NULL, password_hash TEXT NOT NULL, created_at TEXT DEFAULT CURRENT_TIMESTAMP);
    CREATE TABLE reviews (id INTEGER PRIMARY KEY AUTOINCREMENT, user_id INTEGER NOT NULL, filename TEXT, resume_text TEXT, job_description TEXT, ats_score INTEGER, match_score INTEGER, result_json TEXT, cover_letter TEXT, interview_questions_json TEXT, created_at TEXT DEFAULT CURRENT_TIMESTAMP, FOREIGN KEY (user_id) REFERENCES users(id));
    INSERT INTO users (email, password_hash) VALUES ('Mixed@Case.com', 'x'), ('mixed@case.com', 'y'), ('Other@Case.com', 'z');
    INSERT INTO reviews (user_id, filename, result_json, ats_score) VALUES (1, 'old.pdf', '{"ats_score":61,"improved_bullet_points":["old string bullet"]}', 61);
  `);
  old.close();

  const script = `
    const db = require('./db');
    const cols = db.prepare('PRAGMA table_info(users)').all().map(c => c.name);
    const emails = db.prepare('SELECT email FROM users ORDER BY id').all().map(r => r.email);
    const reviews = db.prepare('SELECT COUNT(*) n FROM reviews').get().n;
    const tables = db.prepare("SELECT name FROM sqlite_master WHERE type='table'").all().map(r => r.name);
    console.log(JSON.stringify({ cols, emails, reviews, tables }));
  `;
  const out = JSON.parse(
    execFileSync(process.execPath, ['-e', script], { cwd: path.join(__dirname, '..'), env: { ...process.env, DB_PATH: file } }).toString()
  );
  assert.ok(out.cols.includes('email_verified'));
  assert.ok(out.cols.includes('token_version'));
  assert.ok(out.tables.includes('auth_tokens'));
  assert.equal(out.reviews, 1);
  // 'Other@Case.com' is lower-cased; the pre-existing case-duplicate is left alone rather than crashing.
  assert.ok(out.emails.includes('other@case.com'));
  assert.equal(out.emails.length, 3);
});
