import { sourceOf, type Lead, type SearchInput } from "./types";

// What to call the person: a LinkedIn first name, or a Reddit username without "u/".
export const greetingName = (name: string) => (name.startsWith("u/") ? name.slice(2) : name.split(" ")[0]) || "there";

// Fixed template. Only quotes the post, the community it was posted in and the user's own words,
// so it can't invent facts about the author.
export function draftNote(lead: Lead, input: SearchInput): string {
  const clean = lead.post.replace(/\p{Extended_Pictographic}/gu, "").replace(/\s+/g, " ").trim();
  const sentences = clean.split(/(?<=[.!?])\s/);
  const firstSentence = sentences.find((s) => s.length >= 40) ?? clean;
  const quote = firstSentence.length > 90 ? firstSentence.slice(0, 87) + "..." : firstSentence;
  const offer = input.product.trim().replace(/[.!?]+$/, "");
  const where = sourceOf(lead) === "reddit" && /^r\/\w+$/.test(lead.headline) ? ` in ${lead.headline}` : "";
  return `Hi ${greetingName(lead.name)}, I saw your post${where}: "${quote}" ${offer}. Happy to share a quick idea if that would help, no pressure.`;
}
