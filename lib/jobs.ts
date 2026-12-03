import { randomBytes } from "node:crypto";
import { after } from "next/server";
import { db, type User } from "./db";
import { JobError } from "./jobError";
import { refundSample, refundSearch } from "./usage";

// Searches can take a few minutes, longer than a web request should stay open. So a
// search starts a "job", answers at once with its id, keeps running after the reply
// (Next.js after(): on Vercel the function stays alive up to the route's maxDuration),
// and the page checks the job until it is done. Job state lives in the database, so any
// server instance can answer the checks. The job id is a random 32-character code, so
// only the person who started it can read it.
export type Stage = "collecting" | "scoring" | "drafting";
export type JobKind = "search" | "sample";

// What to give back if the job fails. Kept in the database, so a job lost to a server
// restart still gets its search or sample returned.
export type Refund = { type: "search"; userId: number } | { type: "sample"; userId: number } | { type: "email"; email: string };

const MAX_AGE = 10 * 60 * 1000; // a job still "running" after this is treated as lost
// Finished results are kept just long enough for a refresh to recover them, then deleted.
// The Privacy page and FAQ say "up to 2 hours": change them together with this number.
const KEEP = 2 * 60 * 60 * 1000;

// In production it runs at most once a minute per server instance: it is called on busy routes,
// and a database write on every request would slow them down for nothing. (Every time in
// development, so the tests can check old results are deleted.)
let lastPrune = 0;
export async function pruneJobs() {
  if (process.env.NODE_ENV === "production" && Date.now() - lastPrune < 60_000) return;
  lastPrune = Date.now();
  await db.prepare("DELETE FROM search_jobs WHERE created_at < ?").run(Date.now() - KEEP);
}

type Row = {
  id: string;
  user_id: number | null;
  status: "running" | "done" | "failed";
  stage: Stage;
  result: string | null;
  error: string | null;
  refund: string | null;
  created_at: number;
};

async function giveBack(meta: Refund) {
  if (meta.type === "email") {
    await db.prepare("UPDATE sample_signups SET tries = MAX(tries - 1, 0) WHERE email = ?").run(meta.email);
    return;
  }
  const user = (await db.prepare("SELECT * FROM users WHERE id = ?").get(meta.userId)) as User | undefined;
  if (!user) return;
  if (meta.type === "search") await refundSearch(user);
  else await refundSample(user);
}

async function fail(id: string, message: string) {
  const r = await db
    .prepare("UPDATE search_jobs SET status = 'failed', error = ?, finished_at = ? WHERE id = ? AND status = 'running'")
    .run(message, Date.now(), id);
  if (r.changes !== 1) return; // already finished: nothing to give back
  const row = (await db.prepare("SELECT refund FROM search_jobs WHERE id = ?").get(id)) as { refund: string | null };
  if (row.refund) await giveBack(JSON.parse(row.refund) as Refund);
}

export async function startJob(
  kind: JobKind,
  userId: number | null,
  refund: Refund,
  work: (setStage: (s: Stage) => Promise<void>) => Promise<unknown>
): Promise<string> {
  const now = Date.now();
  await pruneJobs();
  const id = randomBytes(16).toString("hex");
  await db.prepare("INSERT INTO search_jobs (id, user_id, kind, status, refund, created_at) VALUES (?, ?, ?, 'running', ?, ?)").run(
    id,
    userId,
    kind,
    JSON.stringify(refund),
    now
  );

  const setStage = async (s: Stage) => {
    await db.prepare("UPDATE search_jobs SET stage = ? WHERE id = ? AND status = 'running'").run(s, id);
  };
  // Runs after the reply is sent; the request returns the job id straight away.
  after(async () => {
    try {
      const result = await work(setStage);
      await db.prepare("UPDATE search_jobs SET status = 'done', result = ?, finished_at = ? WHERE id = ? AND status = 'running'").run(
        JSON.stringify(result),
        Date.now(),
        id
      );
    } catch (err) {
      console.error(err);
      await fail(id, err instanceof JobError ? err.message : "Couldn't fetch leads right now. Please try again.");
    }
  });
  return id;
}

// Returns the job for the page to show, or null if the id is unknown or isn't theirs.
export async function readJob(id: string, userId: number | null) {
  await pruneJobs();
  let row = (await db.prepare("SELECT * FROM search_jobs WHERE id = ?").get(id)) as Row | undefined;
  if (!row) return null;
  if (row.user_id !== null && row.user_id !== userId) return null;
  if (row.status === "running" && Date.now() - row.created_at > MAX_AGE) {
    await fail(id, "That search took too long and was stopped. It was not counted.");
    row = (await db.prepare("SELECT * FROM search_jobs WHERE id = ?").get(id)) as Row;
  }
  return {
    status: row.status,
    stage: row.stage,
    error: row.error,
    result: row.result ? JSON.parse(row.result) : null,
  };
}
