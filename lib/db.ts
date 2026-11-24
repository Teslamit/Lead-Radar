import fs from "node:fs";
import path from "node:path";
import { DatabaseSync } from "node:sqlite";

// One local SQLite file (data/lead-radar.db, git-ignored; DB_PATH overrides it, which the
// tests use). It needs a server with a persistent disk; serverless hosts would need a
// hosted database instead. Back it up: `npm run backup`.
const g = globalThis as unknown as { __leadRadarDb?: DatabaseSync };

function open() {
  const file = process.env.DB_PATH || path.join(process.cwd(), "data", "lead-radar.db");
  fs.mkdirSync(path.dirname(file), { recursive: true });
  const db = new DatabaseSync(file);
  db.exec(`
    PRAGMA journal_mode = WAL;
    PRAGMA foreign_keys = ON;
    CREATE TABLE IF NOT EXISTS users (
      id INTEGER PRIMARY KEY,
      email TEXT UNIQUE NOT NULL,
      password_hash TEXT NOT NULL,
      plan TEXT NOT NULL DEFAULT 'free',
      dodo_subscription_id TEXT,
      plan_event_at TEXT NOT NULL DEFAULT '',
      created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
    );
    CREATE TABLE IF NOT EXISTS sessions (
      token_hash TEXT PRIMARY KEY,
      user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      expires_at INTEGER NOT NULL
    );
    CREATE TABLE IF NOT EXISTS usage (
      user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      period TEXT NOT NULL,
      count INTEGER NOT NULL DEFAULT 0,
      PRIMARY KEY (user_id, period)
    );
    CREATE TABLE IF NOT EXISTS webhook_events (
      id TEXT PRIMARY KEY,
      type TEXT NOT NULL,
      received_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
    );
  `);
  return db;
}

export const db = (g.__leadRadarDb ??= open());

// Sign-up limits and email checks, added after the first release.
db.exec(`
  CREATE TABLE IF NOT EXISTS signup_attempts (
    id INTEGER PRIMARY KEY,
    ip TEXT NOT NULL,
    at INTEGER NOT NULL
  );
  CREATE INDEX IF NOT EXISTS signup_attempts_at ON signup_attempts (at);
  CREATE TABLE IF NOT EXISTS waitlist (
    email TEXT PRIMARY KEY,
    created_at INTEGER NOT NULL
  );
  CREATE TABLE IF NOT EXISTS email_verifications (
    token_hash TEXT PRIMARY KEY,
    user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    created_at INTEGER NOT NULL,
    expires_at INTEGER NOT NULL
  );
`);
try {
  db.exec("ALTER TABLE users ADD COLUMN email_verified INTEGER NOT NULL DEFAULT 0");
  // Accounts that existed before this check count as verified.
  db.exec("UPDATE users SET email_verified = 1");
} catch {
  // column already there
}

// Older databases made before a column existed: add it.
try {
  db.exec("ALTER TABLE search_jobs ADD COLUMN refund TEXT");
} catch {
  // already there
}
try {
  db.exec("ALTER TABLE saved_leads ADD COLUMN profile_url TEXT NOT NULL DEFAULT ''");
} catch {
  // already there
}

// Added after the first release; runs on every load so existing databases get it too.
db.exec(`
  CREATE TABLE IF NOT EXISTS password_resets (
    token_hash TEXT PRIMARY KEY,
    user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    created_at INTEGER NOT NULL,
    expires_at INTEGER NOT NULL
  );
  CREATE TABLE IF NOT EXISTS login_failures (
    id INTEGER PRIMARY KEY,
    email TEXT NOT NULL,
    ip TEXT NOT NULL,
    at INTEGER NOT NULL
  );
  CREATE INDEX IF NOT EXISTS login_failures_at ON login_failures (at);
  CREATE TABLE IF NOT EXISTS sample_signups (
    email TEXT PRIMARY KEY,
    tries INTEGER NOT NULL DEFAULT 0,
    first_at INTEGER NOT NULL,
    last_at INTEGER NOT NULL
  );
  CREATE TABLE IF NOT EXISTS sample_attempts (
    id INTEGER PRIMARY KEY,
    ip TEXT NOT NULL,
    at INTEGER NOT NULL
  );
  CREATE INDEX IF NOT EXISTS sample_attempts_at ON sample_attempts (at);
  CREATE TABLE IF NOT EXISTS site_reads (
    id INTEGER PRIMARY KEY,
    ip TEXT NOT NULL,
    at INTEGER NOT NULL
  );
  CREATE INDEX IF NOT EXISTS site_reads_at ON site_reads (at);
  CREATE TABLE IF NOT EXISTS saved_leads (
    id INTEGER PRIMARY KEY,
    user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    url TEXT NOT NULL,
    name TEXT NOT NULL,
    headline TEXT NOT NULL DEFAULT '',
    post TEXT NOT NULL,
    posted_at TEXT NOT NULL DEFAULT '',
    score INTEGER NOT NULL DEFAULT 0,
    reason TEXT NOT NULL DEFAULT '',
    draft TEXT NOT NULL DEFAULT '',
    list_name TEXT NOT NULL DEFAULT 'General',
    status TEXT NOT NULL DEFAULT 'new',
    note TEXT NOT NULL DEFAULT '',
    saved_at INTEGER NOT NULL,
    updated_at INTEGER NOT NULL,
    UNIQUE (user_id, url)
  );
  CREATE INDEX IF NOT EXISTS saved_leads_user ON saved_leads (user_id, saved_at);
  CREATE TABLE IF NOT EXISTS search_jobs (
    id TEXT PRIMARY KEY,
    user_id INTEGER,
    kind TEXT NOT NULL,
    status TEXT NOT NULL,
    stage TEXT NOT NULL DEFAULT 'collecting',
    result TEXT,
    error TEXT,
    refund TEXT,
    created_at INTEGER NOT NULL,
    finished_at INTEGER
  );
`);

export type User = { id: number; email: string; plan: string; dodo_subscription_id: string | null; plan_event_at: string; email_verified: number };
