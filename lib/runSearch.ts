import { analyzeLeads } from "./analyzeLeads";
import { draftNote } from "./draftNote";
import { findLeads, scoreLead } from "./findLeads";
import type { Stage } from "./jobs";
import type { LeadWithDraft, SearchInput } from "./types";

// Finds the posts, rates them (Gemini; the keyword score only when there is no Gemini key),
// writes the draft notes, and returns every lead best-first. Throws if the posts
// can't be fetched.
export async function runSearch(
  input: SearchInput,
  onStage: (s: Stage) => void | Promise<void> = () => {}
): Promise<{ leads: LeadWithDraft[]; sample: boolean }> {
  await onStage("collecting");
  const found = await findLeads(input);
  await onStage("scoring");

  // Throws if Gemini is set up but unavailable, so the search fails and is given back
  // instead of showing rough word-count scores as if they were real ratings.
  const analysis = await analyzeLeads(found.leads, input);

  await onStage("drafting");
  const leads = found.leads
    .map((lead, i) => ({
      ...lead,
      score: analysis?.[i]?.score ?? scoreLead(lead, input.keywords),
      reason: analysis?.[i]?.reason,
      draft: draftNote(lead, input),
    }))
    .sort((a, b) => b.score - a.score || b.postedAt.localeCompare(a.postedAt));

  return { leads, sample: found.sample };
}
