import { fakeLeads } from "./fakeLeads";
import type { Lead, SearchInput } from "./types";

// The one place to swap in a real data source later. Keep the return shape.
export function findLeads(_input: SearchInput): Lead[] {
  return fakeLeads;
}

// Fit score 1 to 10: the share of the user's keywords found in the post.
export function scoreLead(lead: Lead, keywords: string[]): number {
  if (keywords.length === 0) return 1;
  const text = lead.post.toLowerCase();
  const hits = keywords.filter((k) => text.includes(k.toLowerCase())).length;
  return 1 + Math.round((9 * hits) / keywords.length);
}
