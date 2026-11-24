import { STATUS_LABEL, type SavedLead } from "./savedLeads";
import type { LeadWithDraft } from "./types";

// Quote every cell; a leading = + - @ would run as a formula in Excel, so prefix it.
function cell(value: string | number): string {
  let text = String(value);
  if (/^[=+\-@]/.test(text)) text = "'" + text;
  return `"${text.replace(/"/g, '""')}"`;
}

export function toCsv(leads: LeadWithDraft[]): string {
  const header = ["Score", "Reason", "Name", "Headline", "Profile URL", "Post", "Post URL", "Posted", "Draft note"];
  const rows = leads.map((l) => [l.score, l.reason ?? "", l.name, l.headline, l.profileUrl ?? "", l.post, l.url, l.postedAt, l.draft]);
  return [header, ...rows].map((r) => r.map(cell).join(",")).join("\r\n");
}

// The saved list, with the person's own status, list and notes.
export function savedToCsv(leads: SavedLead[]): string {
  const header = ["Status", "List", "Score", "Name", "Headline", "Profile URL", "Post", "Post URL", "Posted", "Draft note", "My note", "Saved on"];
  const rows = leads.map((l) => [
    STATUS_LABEL[l.status], l.list, l.score, l.name, l.headline, l.profileUrl, l.post, l.url, l.postedAt, l.draft, l.note, new Date(l.savedAt).toISOString().slice(0, 10),
  ]);
  return [header, ...rows].map((r) => r.map(cell).join(",")).join("\r\n");
}
