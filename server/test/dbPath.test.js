const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const Database = require('better-sqlite3');
const { resolveDbPath } = require('../lib/dbPath');

const quiet = () => {};

test('DB_PATH always wins', () => {
  assert.equal(resolveDbPath({ env: { DB_PATH: '/x/y.db' }, log: quiet }), '/x/y.db');
});

test('a normal folder keeps the database in server/data', () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'plain-'));
  const result = resolveDbPath({ dirname: path.join(dir, 'server', 'lib'), env: {}, log: quiet });
  assert.equal(result, path.join(dir, 'server', 'data', 'app.db'));
});

test('inside OneDrive the database moves to a local folder and existing data is copied once', () => {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'dbpath-'));
  const projectLib = path.join(root, 'OneDrive', 'Desktop', 'app', 'server', 'lib');
  const dataDir = path.join(root, 'OneDrive', 'Desktop', 'app', 'server', 'data');
  fs.mkdirSync(projectLib, { recursive: true });
  fs.mkdirSync(dataDir, { recursive: true });

  const old = new Database(path.join(dataDir, 'app.db'));
  old.exec("CREATE TABLE t (v TEXT); INSERT INTO t VALUES ('keep me');");
  old.close();

  const env = { LOCALAPPDATA: path.join(root, 'LocalAppData') };
  const moved = resolveDbPath({ dirname: projectLib, env, log: quiet });
  assert.equal(moved, path.join(root, 'LocalAppData', 'ResumeReviewer', 'app.db'));

  const copy = new Database(moved, { readonly: true });
  assert.equal(copy.prepare('SELECT v FROM t').get().v, 'keep me');
  copy.close();

  // Second start must not overwrite newer data with the old copy.
  const again = new Database(moved);
  again.exec("INSERT INTO t VALUES ('newer')");
  again.close();
  resolveDbPath({ dirname: projectLib, env, log: quiet });
  const check = new Database(moved, { readonly: true });
  assert.equal(check.prepare('SELECT COUNT(*) n FROM t').get().n, 2);
  check.close();
});

test('an existing ResumeRadar folder from an earlier version keeps being used', () => {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'legacy-'));
  const projectLib = path.join(root, 'OneDrive', 'app', 'server', 'lib');
  fs.mkdirSync(projectLib, { recursive: true });
  const legacyDir = path.join(root, 'LocalAppData', 'ResumeRadar');
  fs.mkdirSync(legacyDir, { recursive: true });
  const old = new Database(path.join(legacyDir, 'app.db'));
  old.exec("CREATE TABLE t (v TEXT); INSERT INTO t VALUES ('earlier data');");
  old.close();

  const result = resolveDbPath({ dirname: projectLib, env: { LOCALAPPDATA: path.join(root, 'LocalAppData') }, log: quiet });
  assert.equal(result, path.join(legacyDir, 'app.db'));
});
