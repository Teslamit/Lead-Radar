import type { Lead, SearchInput } from "./types";

// Fixed template. Only quotes the post and the user's own words, so it
// can't invent facts about the author.
export function draftNote(lead: Lead, input: SearchInput): string {
  const firstName = lead.name.split(" ")[0];
  const clean = lead.post.replace(/\p{Extended_Pictographic}/gu, "").replace(/\s+/g, " ").trim();
  const sentences = clean.split(/(?<=[.!?])\s/);
  const firstSentence = sentences.find((s) => s.length >= 40) ?? clean;
  const quote = firstSentence.length > 90 ? firstSentence.slice(0, 87) + "..." : firstSentence;
  const offer = input.product.trim().replace(/[.!?]+$/, "");
  return `Hi ${firstName}, I saw your post: "${quote}" ${offer}. Happy to share a quick idea if that would help, no pressure.`;
}
