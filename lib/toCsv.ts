import type { LeadWithDraft } from "./types";

// Quote every cell; a leading = + - @ would run as a formula in Excel, so prefix it.
function cell(value: string | number): string {
  let text = String(value);
  if (/^[=+\-@]/.test(text)) text = "'" + text;
  return `"${text.replace(/"/g, '""')}"`;
}

export function toCsv(leads: LeadWithDraft[]): string {
  const header = ["Score", "Reason", "Name", "Headline", "Post", "Post URL", "Posted", "Draft note"];
  const rows = leads.map((l) => [l.score, l.reason ?? "", l.name, l.headline, l.post, l.url, l.postedAt, l.draft]);
  return [header, ...rows].map((r) => r.map(cell).join(",")).join("\r\n");
}
