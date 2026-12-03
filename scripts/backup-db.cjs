// Makes a safe copy of the LOCAL database file: npm run backup
// On Vercel the database is on Turso, which keeps its own point-in-time backups (turso db restore).
// Run it every day (Windows Task Scheduler or cron) and copy the backups folder somewhere else too,
// because a backup on the same disk doesn't help if the disk dies. Keeps the newest 14 copies.
const fs = require("fs");
const path = require("path");
const { DatabaseSync } = require("node:sqlite");

const root = path.join(__dirname, "..");
const source = process.env.DB_PATH || path.join(root, "data", "lead-radar.db");
const dir = process.env.BACKUP_DIR || path.join(root, "backups");
const KEEP = 14;

if (!fs.existsSync(source)) {
  console.error(`FAILED: no database at ${source}`);
  process.exit(1);
}
fs.mkdirSync(dir, { recursive: true });

const now = new Date();
const stamp = now.toISOString().slice(0, 16).replace(/[-:T]/g, "").replace(/^(\d{8})/, "$1-");
const target = path.join(dir, `lead-radar-${stamp}.db`);
if (fs.existsSync(target)) fs.unlinkSync(target); // VACUUM INTO needs a new file

// VACUUM INTO writes a consistent copy even while the site is running.
const db = new DatabaseSync(source);
db.exec(`VACUUM INTO '${target.replace(/'/g, "''")}'`);
db.close();

// Check the copy opens and has the data.
const copy = new DatabaseSync(target);
const users = copy.prepare("SELECT COUNT(*) AS c FROM users").get().c;
copy.close();

const old = fs
  .readdirSync(dir)
  .filter((f) => /^lead-radar-.*\.db$/.test(f))
  .sort()
  .reverse()
  .slice(KEEP);
old.forEach((f) => fs.unlinkSync(path.join(dir, f)));

console.log(`backup ok: ${target} (${Math.round(fs.statSync(target).size / 1024)} KB, ${users} users). Kept ${Math.min(KEEP, fs.readdirSync(dir).length)} copies.`);
