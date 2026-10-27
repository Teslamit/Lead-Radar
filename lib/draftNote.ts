import type { Lead, SearchInput } from "./types";

// Fixed template. Only quotes the post and the user's own words, so it
// can't invent facts about the author.
export function draftNote(lead: Lead, input: SearchInput): string {
  const firstName = lead.name.split(" ")[0];
  const firstSentence = lead.post.split(/(?<=[.!?])\s/)[0];
  const quote = firstSentence.length > 90 ? firstSentence.slice(0, 87) + "..." : firstSentence;
  const offer = input.product.trim().replace(/[.!?]+$/, "");
  return `Hi ${firstName}, I saw your post: "${quote}" ${offer}. Happy to share a quick idea if that would help, no pressure.`;
}
