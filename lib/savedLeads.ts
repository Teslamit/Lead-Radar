// Leads a person chose to save: shared types and plain helpers. No database code here, so the page can import it.

export const STATUSES = ["new", "contacted", "replied", "won", "not_a_fit"] as const;
export type Status = (typeof STATUSES)[number];
export const STATUS_LABEL: Record<Status, string> = {
  new: "New",
  contacted: "Contacted",
  replied: "Replied",
  won: "Won",
  not_a_fit: "Not a fit",
};

export const DEFAULT_LIST = "General";
export const MAX_SAVED = 200; // per account: keeps what we store about other people small

// What a saved lead looks like in the API and on the page.
export type SavedLead = {
  id: number;
  url: string;
  profileUrl: string; // the author's LinkedIn or Reddit profile, or "" when we don't have it
  name: string;
  headline: string;
  post: string;
  postedAt: string;
  score: number;
  reason: string;
  draft: string;
  status: Status;
  list: string;
  note: string;
  savedAt: number;
  updatedAt: number;
  followUpAt: number | null; // when to follow up (ms), set when marked Contacted; null = no reminder
};

export type SavedSummary = {
  leads: SavedLead[];
  lists: string[];
  counts: Record<Status, number>;
  limit: number;
};

// "  my   clients " -> "my clients"; empty -> General; at most 40 characters.
export function cleanList(raw: unknown): string {
  const name = String(raw ?? "").replace(/\s+/g, " ").trim().slice(0, 40);
  return name || DEFAULT_LIST;
}

// Follow-up reminders: marking a lead Contacted sets one DEFAULT_FOLLOW_UP days ahead; the person can
// pick another of FOLLOW_UP_DAYS (0 = none). Any other status clears it.
export const FOLLOW_UP_DAYS = [0, 1, 3, 7, 14];
export const DEFAULT_FOLLOW_UP = 3;
export const DAY_MS = 24 * 60 * 60 * 1000;

export const isDue = (l: Pick<SavedLead, "status" | "followUpAt">, now = Date.now()) =>
  l.status === "contacted" && l.followUpAt !== null && l.followUpAt <= now;

// A short second note. Like the first draft it quotes only the person's own post.
export function followUpDraft(l: Pick<SavedLead, "name" | "post">): string {
  const first = (l.name.startsWith("u/") ? l.name.slice(2) : l.name.split(" ")[0]) || "there";
  const sentence = l.post.split(/(?<=[.!?])\s/)[0].trim();
  const quote = sentence.length > 90 ? sentence.slice(0, 87) + "..." : sentence;
  return `Hi ${first}, just following up on my note about your post: "${quote}" If it's still on your plate, I'm happy to help. No worries if not.`;
}

// Cuts a text to a limit, so nothing huge is ever stored.
export const clip = (raw: unknown, max: number): string => String(raw ?? "").trim().slice(0, max);
