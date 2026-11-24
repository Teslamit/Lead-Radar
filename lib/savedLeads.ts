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
  profileUrl: string; // the author's LinkedIn profile, or "" when we don't have it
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

// Cuts a text to a limit, so nothing huge is ever stored.
export const clip = (raw: unknown, max: number): string => String(raw ?? "").trim().slice(0, max);
