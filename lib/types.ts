export type SearchInput = {
  product: string;
  audience: string;
  keywords: string[];
};

export type Lead = {
  name: string;
  headline: string;
  post: string;
  url: string;
  postedAt: string;
  profileUrl?: string; // the author's public LinkedIn profile, when the source gives one
};

// Keeps only a plain https LinkedIn profile link (linkedin.com/in/name), without any query or fragment.
// Anything else becomes "", so a link shown as a button can never be a script or another site.
export function cleanProfileUrl(raw: unknown): string {
  try {
    const u = new URL(String(raw ?? "").trim());
    const host = u.hostname.toLowerCase();
    if (u.protocol !== "https:" || (host !== "linkedin.com" && !host.endsWith(".linkedin.com"))) return "";
    if (!/^\/in\/[^/\s]+\/?$/.test(u.pathname)) return "";
    return `https://www.linkedin.com${u.pathname}`.slice(0, 200);
  } catch {
    return "";
  }
}

export type LeadWithDraft = Lead & {
  score: number; // 1 to 10
  reason?: string; // one line from Gemini, when analysis ran
  draft: string;
};
