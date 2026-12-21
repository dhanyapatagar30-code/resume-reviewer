const fs = require('fs');
const os = require('os');
const path = require('path');

// Folders that sync files in the background. SQLite keeps its database open and
// constantly rewrites it, which can clash with sync tools (locks, stalls, corruption).
const CLOUD_SYNC_FOLDER = /onedrive|dropbox|google ?drive|icloud|box sync/i;

function copyIfExists(from, to) {
  if (fs.existsSync(from)) fs.copyFileSync(from, to);
}

// Decides where the database file lives.
//  1. DB_PATH always wins.
//  2. Normal folders: server/data/app.db.
//  3. Inside a cloud-synced folder (e.g. OneDrive): a safe local folder instead, and
//     any existing database is copied there once so no data is lost.
function resolveDbPath({ dirname = __dirname, env = process.env, log = console.log } = {}) {
  if (env.DB_PATH) return env.DB_PATH;

  const localFile = path.join(dirname, '..', 'data', 'app.db');
  if (!CLOUD_SYNC_FOLDER.test(path.resolve(dirname))) return localFile;

  const base = env.LOCALAPPDATA || env.XDG_DATA_HOME || path.join(os.homedir(), '.local', 'share');
  const legacyFile = path.join(base, 'ResumeRadar', 'app.db'); // folder name used by earlier versions
  const safeFile = fs.existsSync(legacyFile) ? legacyFile : path.join(base, 'ResumeReviewer', 'app.db');

  if (!fs.existsSync(safeFile)) {
    fs.mkdirSync(path.dirname(safeFile), { recursive: true });
    if (fs.existsSync(localFile)) {
      copyIfExists(localFile, safeFile);
      copyIfExists(`${localFile}-wal`, `${safeFile}-wal`);
      copyIfExists(`${localFile}-shm`, `${safeFile}-shm`);
      log(`[db] Copied your existing database out of a cloud-synced folder to: ${safeFile}`);
    }
  }
  log(`[db] This project is in a cloud-synced folder, so the database is stored at: ${safeFile}`);
  return safeFile;
}

module.exports = { resolveDbPath, CLOUD_SYNC_FOLDER };
