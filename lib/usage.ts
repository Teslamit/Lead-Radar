import { db, type User } from "./db";
import { planById } from "./plans";

const periodKey = (period: string) => (period === "month" ? new Date().toISOString().slice(0, 7) : "lifetime");

export function usageFor(user: User) {
  const plan = planById(user.plan);
  const row = db
    .prepare("SELECT count FROM usage WHERE user_id = ? AND period = ?")
    .get(user.id, periodKey(plan.period)) as { count: number } | undefined;
  return { plan, left: Math.max(0, plan.limit - (row?.count ?? 0)) };
}

// Takes one search from the user's allowance. Atomic, so parallel requests
// can't go over the limit. Returns false when none are left.
export function reserveSearch(user: User): boolean {
  const plan = planById(user.plan);
  const period = periodKey(plan.period);
  db.prepare("INSERT OR IGNORE INTO usage (user_id, period, count) VALUES (?, ?, 0)").run(user.id, period);
  const r = db
    .prepare("UPDATE usage SET count = count + 1 WHERE user_id = ? AND period = ? AND count < ?")
    .run(user.id, period, plan.limit);
  return r.changes === 1;
}

// Gives the search back when it failed before returning results.
export function refundSearch(user: User) {
  const period = periodKey(planById(user.plan).period);
  db.prepare("UPDATE usage SET count = MAX(count - 1, 0) WHERE user_id = ? AND period = ?").run(user.id, period);
}

// Free 1-lead samples for signed-in users. Counted per calendar month, whatever the plan,
// in the same table under a "sample:" key. Each plan has its own allowance (plans.ts).
const sampleKey = () => `sample:${new Date().toISOString().slice(0, 7)}`;

export function sampleUsageFor(user: User) {
  const plan = planById(user.plan);
  const row = db
    .prepare("SELECT count FROM usage WHERE user_id = ? AND period = ?")
    .get(user.id, sampleKey()) as { count: number } | undefined;
  return { plan, left: Math.max(0, plan.sampleTries - (row?.count ?? 0)) };
}

export function reserveSample(user: User): boolean {
  const plan = planById(user.plan);
  db.prepare("INSERT OR IGNORE INTO usage (user_id, period, count) VALUES (?, ?, 0)").run(user.id, sampleKey());
  const r = db
    .prepare("UPDATE usage SET count = count + 1 WHERE user_id = ? AND period = ? AND count < ?")
    .run(user.id, sampleKey(), plan.sampleTries);
  return r.changes === 1;
}

export function refundSample(user: User) {
  db.prepare("UPDATE usage SET count = MAX(count - 1, 0) WHERE user_id = ? AND period = ?").run(user.id, sampleKey());
}
