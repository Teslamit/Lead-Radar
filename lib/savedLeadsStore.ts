import { db } from "./db";
import { clip, cleanList, DAY_MS, DEFAULT_FOLLOW_UP, MAX_SAVED, STATUSES, type SavedLead, type SavedSummary, type Status } from "./savedLeads";
import { cleanProfileUrl } from "./types";

// Saved leads live in the saved_leads table, one row per (account, post link). Every query is
// limited to the signed-in account's own rows.
type Row = {
  id: number; url: string; profile_url: string; name: string; headline: string; post: string; posted_at: string; score: number;
  reason: string; draft: string; list_name: string; status: Status; note: string; saved_at: number; updated_at: number;
  follow_up_at: number | null;
};

const toLead = (r: Row): SavedLead => ({
  id: r.id, url: r.url, profileUrl: cleanProfileUrl(r.profile_url), name: r.name, headline: r.headline, post: r.post, postedAt: r.posted_at, score: r.score,
  reason: r.reason, draft: r.draft, status: r.status, list: r.list_name, note: r.note, savedAt: r.saved_at, updatedAt: r.updated_at,
  followUpAt: r.follow_up_at ?? null,
});

export async function summary(userId: number): Promise<SavedSummary> {
  const rows = await db.prepare("SELECT * FROM saved_leads WHERE user_id = ? ORDER BY saved_at DESC, id DESC").all(userId) as Row[];
  const counts = Object.fromEntries(STATUSES.map((s) => [s, 0])) as Record<Status, number>;
  for (const r of rows) counts[r.status] = (counts[r.status] ?? 0) + 1;
  const lists = [...new Set(rows.map((r) => r.list_name))].sort((a, b) => a.localeCompare(b));
  return { leads: rows.map(toLead), lists, counts, limit: MAX_SAVED };
}

export const savedUrls = async (userId: number): Promise<string[]> =>
  ((await db.prepare("SELECT url FROM saved_leads WHERE user_id = ?").all(userId) as { url: string }[])).map((r) => r.url);

export const countSaved = async (userId: number): Promise<number> =>
  (await db.prepare("SELECT COUNT(*) AS c FROM saved_leads WHERE user_id = ?").get(userId) as { c: number }).c;

// Returns a clean lead from whatever the page sent, or null when it isn't a usable lead.
export function parseNewLead(raw: any): { url: string; profileUrl: string; name: string; headline: string; post: string; postedAt: string; score: number; reason: string; draft: string } | null {
  const url = clip(raw?.url, 500);
  let ok = false;
  try {
    ok = ["http:", "https:"].includes(new URL(url).protocol); // the link is shown as a button, so only web links
  } catch {}
  const post = clip(raw?.post, 3000);
  if (!ok || !post) return null;
  const score = Math.round(Number(raw?.score));
  return {
    url, post,
    profileUrl: cleanProfileUrl(raw?.profileUrl),
    name: clip(raw?.name, 120) || "Unknown",
    headline: clip(raw?.headline, 200),
    postedAt: clip(raw?.postedAt, 20),
    score: Number.isFinite(score) ? Math.min(10, Math.max(0, score)) : 0,
    reason: clip(raw?.reason, 200),
    draft: clip(raw?.draft, 1500),
  };
}

// Saves a lead into a list. false = this post was already saved (nothing changes).
export async function save(userId: number, lead: NonNullable<ReturnType<typeof parseNewLead>>, list: unknown): Promise<boolean> {
  const now = Date.now();
  const r = await db
    .prepare(
      `INSERT OR IGNORE INTO saved_leads (user_id, url, profile_url, name, headline, post, posted_at, score, reason, draft, list_name, saved_at, updated_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
    )
    .run(userId, lead.url, lead.profileUrl, lead.name, lead.headline, lead.post, lead.postedAt, lead.score, lead.reason, lead.draft, cleanList(list), now, now);
  return r.changes === 1;
}

// Changes the parts of a saved lead a person can edit. Returns the lead, or null if it isn't theirs.
export async function update(
  userId: number,
  id: number,
  changes: { status?: unknown; note?: unknown; list?: unknown; draft?: unknown; followUpDays?: number }
): Promise<SavedLead | null> {
  const sets: string[] = [];
  const args: (string | number | null)[] = [];
  // When to follow up: undefined = leave it; 0 = no reminder.
  let followUpDays = changes.followUpDays;
  if (changes.status !== undefined) {
    if (!STATUSES.includes(changes.status as Status)) return null;
    sets.push("status = ?");
    args.push(changes.status as string);
    // Contacted starts a reminder; any other status means there is nothing to follow up.
    if (followUpDays === undefined) followUpDays = changes.status === "contacted" ? DEFAULT_FOLLOW_UP : 0;
  }
  if (followUpDays !== undefined) {
    sets.push("follow_up_at = ?", "reminded_at = NULL");
    args.push(followUpDays > 0 ? Date.now() + followUpDays * DAY_MS : null);
  }
  if (changes.note !== undefined) { sets.push("note = ?"); args.push(clip(changes.note, 1000)); }
  if (changes.list !== undefined) { sets.push("list_name = ?"); args.push(cleanList(changes.list)); }
  if (changes.draft !== undefined) { sets.push("draft = ?"); args.push(clip(changes.draft, 1500)); }
  if (!sets.length) return null;
  const r = await db.prepare(`UPDATE saved_leads SET ${sets.join(", ")}, updated_at = ? WHERE id = ? AND user_id = ?`).run(...args, Date.now(), id, userId);
  if (r.changes !== 1) return null;
  return toLead(await db.prepare("SELECT * FROM saved_leads WHERE id = ? AND user_id = ?").get(id, userId) as Row);
}

export const remove = async (userId: number, id: number): Promise<boolean> =>
  (await db.prepare("DELETE FROM saved_leads WHERE id = ? AND user_id = ?").run(id, userId)).changes === 1;

export const removeAll = async (userId: number): Promise<number> => (await db.prepare("DELETE FROM saved_leads WHERE user_id = ?").run(userId)).changes;
