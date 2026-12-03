import fs from "node:fs";
import path from "node:path";
import { createClient, type Client, type InValue, type ResultSet, type Transaction } from "@libsql/client";

// The database is libSQL (SQLite). In production (Vercel) it is a hosted Turso database:
// set TURSO_DATABASE_URL and TURSO_AUTH_TOKEN. Locally, with no TURSO_DATABASE_URL, it is the
// file data/lead-radar.db (git-ignored; DB_PATH overrides it, which the tests use).
// Every call is async: `await db.prepare(sql).get(...args)`.
const g = globalThis as unknown as { __leadRadarDb?: Client; __leadRadarReady?: Promise<void>; __leadRadarVersion?: number };

function client(): Client {
  if (g.__leadRadarDb) return g.__leadRadarDb;
  const remote = process.env.TURSO_DATABASE_URL;
  if (!remote && process.env.VERCEL) throw new Error("TURSO_DATABASE_URL is not set. Vercel has no lasting disk, so it needs Turso.");
  let url = remote;
  if (!url) {
    const file = process.env.DB_PATH || path.join(process.cwd(), "data", "lead-radar.db");
    fs.mkdirSync(path.dirname(file), { recursive: true });
    url = "file:" + file;
  }
  g.__leadRadarDb = createClient({ url, authToken: process.env.TURSO_AUTH_TOKEN });
  return g.__leadRadarDb;
}

const SCHEMA = `
CREATE TABLE IF NOT EXISTS users (
      id INTEGER PRIMARY KEY,
      email TEXT UNIQUE NOT NULL,
      password_hash TEXT NOT NULL,
      plan TEXT NOT NULL DEFAULT 'free',
      plan_until INTEGER,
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
CREATE TABLE IF NOT EXISTS payments (
      order_id TEXT PRIMARY KEY,
      user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      plan TEXT NOT NULL,
      amount INTEGER NOT NULL,
      created_at INTEGER NOT NULL,
      payment_id TEXT,
      paid_at INTEGER
    );
CREATE INDEX IF NOT EXISTS payments_user ON payments (user_id);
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
`;

// Columns added after the first release. Each fails harmlessly once it exists.
const ADDED_COLUMNS = [
  "ALTER TABLE search_jobs ADD COLUMN refund TEXT",
  "ALTER TABLE saved_leads ADD COLUMN profile_url TEXT NOT NULL DEFAULT ''",
  // follow-up reminders: when it is due, and when we last emailed about it
  "ALTER TABLE saved_leads ADD COLUMN follow_up_at INTEGER",
  "ALTER TABLE saved_leads ADD COLUMN reminded_at INTEGER",
  "ALTER TABLE users ADD COLUMN reminder_emails INTEGER NOT NULL DEFAULT 1",
  // when a paid plan ends (ms). Razorpay one-off payments of 30 days replaced subscriptions on 2026-12-04;
  // older databases keep unused dodo_* / razorpay_subscription_id / plan_event_at columns.
  "ALTER TABLE users ADD COLUMN plan_until INTEGER",
];

// Raise this when SCHEMA or ADDED_COLUMNS change, so every database runs the setup again once.
const SCHEMA_VERSION = 5;

async function migrate() {
  const c = client();
  if (!process.env.TURSO_DATABASE_URL) await c.execute("PRAGMA journal_mode = WAL");
  // Fast path for a new server instance (every cold start on Vercel): one query instead of the full setup.
  try {
    const rs = await c.execute("SELECT version FROM schema_version");
    if (Number(rs.rows[0]?.[0]) === SCHEMA_VERSION) return;
  } catch {
    // no table yet: first run
  }
  await c.executeMultiple(SCHEMA);
  try {
    await c.execute("ALTER TABLE users ADD COLUMN email_verified INTEGER NOT NULL DEFAULT 0");
    // Accounts that existed before this check count as verified.
    await c.execute("UPDATE users SET email_verified = 1");
  } catch {
    // column already there
  }
  for (const sql of ADDED_COLUMNS) {
    try {
      await c.execute(sql);
    } catch {
      // already there
    }
  }
  await c.executeMultiple(
    `CREATE TABLE IF NOT EXISTS schema_version (version INTEGER NOT NULL); DELETE FROM schema_version; INSERT INTO schema_version VALUES (${SCHEMA_VERSION});`
  );
}

// Creates the tables once per server process (and again if the code's SCHEMA_VERSION changed while
// it was running, as in development). A failed attempt is retried on the next call.
function ready(): Promise<void> {
  if (g.__leadRadarVersion !== SCHEMA_VERSION) {
    g.__leadRadarVersion = SCHEMA_VERSION;
    g.__leadRadarReady = undefined;
  }
  g.__leadRadarReady ??= migrate().catch((err) => {
    g.__leadRadarReady = undefined;
    throw err;
  });
  return g.__leadRadarReady;
}

type Runner = { execute(stmt: { sql: string; args: InValue[] }): Promise<ResultSet> };

const toObject = (rs: ResultSet, i: number) => Object.fromEntries(rs.columns.map((c, j) => [c, rs.rows[i][j]]));

function statements(runner: () => Promise<Runner>) {
  return {
    prepare(sql: string) {
      const exec = async (args: InValue[]) => (await runner()).execute({ sql, args });
      return {
        async get(...args: InValue[]): Promise<unknown> {
          const rs = await exec(args);
          return rs.rows.length ? toObject(rs, 0) : undefined;
        },
        async all(...args: InValue[]): Promise<unknown[]> {
          const rs = await exec(args);
          return rs.rows.map((_, i) => toObject(rs, i));
        },
        async run(...args: InValue[]) {
          const rs = await exec(args);
          return { changes: rs.rowsAffected, lastInsertRowid: Number(rs.lastInsertRowid ?? 0) };
        },
      };
    },
  };
}

export type Db = ReturnType<typeof statements>;

export const db = {
  ...statements(async () => {
    await ready();
    return client();
  }),
  // Runs fn in one write transaction: everything commits together or nothing does.
  async transaction<T>(fn: (tx: Db) => Promise<T>): Promise<T> {
    await ready();
    const tx: Transaction = await client().transaction("write");
    try {
      const result = await fn(statements(async () => tx));
      await tx.commit();
      return result;
    } catch (err) {
      await tx.rollback().catch(() => {});
      throw err;
    } finally {
      tx.close();
    }
  },
};

export type User = {
  id: number;
  email: string;
  plan: string;
  plan_until: number | null; // a paid plan counts as Free after this (getUser does that)
  email_verified: number;
  reminder_emails: number;
};
