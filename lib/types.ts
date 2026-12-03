export type SearchInput = {
  product: string;
  audience: string;
  keywords: string[];
  communities?: string[]; // Reddit communities (subreddit names, no "r/"); empty = LinkedIn only
};

export type LeadSource = "linkedin" | "reddit";

export type Lead = {
  name: string;
  headline: string; // LinkedIn: the author's headline; Reddit: the community, e.g. "r/freelance"
  post: string;
  url: string;
  postedAt: string;
  profileUrl?: string; // the author's public LinkedIn or Reddit profile, when the source gives one
  source?: LeadSource; // missing = linkedin
};

export const MAX_COMMUNITIES = 3;

// Where a lead came from, worked out from its post link (also for saved leads, which don't store it).
export function sourceOf(lead: { url: string; source?: LeadSource }): LeadSource {
  if (lead.source) return lead.source;
  try {
    const host = new URL(lead.url).hostname.toLowerCase();
    return host === "reddit.com" || host.endsWith(".reddit.com") ? "reddit" : "linkedin";
  } catch {
    return "linkedin";
  }
}

// Keeps only a plain https profile link, without any query or fragment:
// LinkedIn (linkedin.com/in/name) or Reddit (reddit.com/user/name or /u/name).
// Anything else becomes "", so a link shown as a button can never be a script or another site.
export function cleanProfileUrl(raw: unknown): string {
  try {
    const u = new URL(String(raw ?? "").trim());
    const host = u.hostname.toLowerCase();
    if (u.protocol !== "https:") return "";
    if (host === "linkedin.com" || host.endsWith(".linkedin.com")) {
      if (!/^\/in\/[^/\s]+\/?$/.test(u.pathname)) return "";
      return `https://www.linkedin.com${u.pathname}`.slice(0, 200);
    }
    if (host === "reddit.com" || host.endsWith(".reddit.com")) {
      const name = u.pathname.match(/^\/(?:user|u)\/([A-Za-z0-9_-]{3,20})\/?$/)?.[1];
      return name ? redditProfileUrl(name) : "";
    }
    return "";
  } catch {
    return "";
  }
}

// A Reddit username's public profile page, or "" for deleted or invalid names.
export function redditProfileUrl(username: unknown): string {
  const name = String(username ?? "").replace(/^\/?u\//i, "");
  if (!/^[A-Za-z0-9_-]{3,20}$/.test(name) || /^(\[deleted\]|deleted|AutoModerator)$/i.test(name)) return "";
  return `https://www.reddit.com/user/${name}/`;
}

// Reddit as a lead source. Switched off on 2026-12-04 at the owner's request: Reddit now refuses the
// Apify scraper (0 posts, each run still costs money). While off, community names are dropped
// everywhere (search, sample, Fill from my website) and the Reddit box is hidden. To switch it back
// on, set true and restore the Reddit wording on the pages (see CLAUDE.md).
export const REDDIT_ON = false;

// "r/freelance, SmallBusiness https://www.reddit.com/r/Upwork/" -> ["freelance", "SmallBusiness", "Upwork"].
// Only valid community names (2 to 21 letters, digits or _), no repeats, at most MAX_COMMUNITIES.
export function cleanCommunities(raw: unknown): string[] {
  if (!REDDIT_ON) return [];
  const out: string[] = [];
  for (const part of String(raw ?? "").split(/[\s,;]+/)) {
    const name = part.replace(/^(?:https?:\/\/)?(?:[a-z]+\.)?reddit\.com/i, "").replace(/^\/?r\//i, "").replace(/\/.*$/, "");
    if (!/^[A-Za-z0-9_]{2,21}$/.test(name)) continue;
    if (out.some((c) => c.toLowerCase() === name.toLowerCase())) continue;
    out.push(name);
    if (out.length === MAX_COMMUNITIES) break;
  }
  return out;
}

export type LeadWithDraft = Lead & {
  score: number; // 1 to 10
  reason?: string; // one line from Gemini, when analysis ran
  draft: string;
};
