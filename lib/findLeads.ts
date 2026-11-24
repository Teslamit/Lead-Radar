import { fakeLeads } from "./fakeLeads";
import { cleanProfileUrl, type Lead, type SearchInput } from "./types";

const DEFAULT_SOURCE = "yugenox"; // main LinkedIn post source (see SOURCES below)
// Posts asked for per keyword. Tested 2026-10 with the yugenox source: 5 per keyword gave only 3 to 4
// usable leads in ~105 s; 10 per keyword gave ~22 in ~260 s. Too few leads is worse than a slower
// search, so the default is 10. Override with POSTS_PER_KEYWORD in .env.local.
const POSTS_PER_KEYWORD = Number(process.env.POSTS_PER_KEYWORD) || 10;
const MAX_LEADS = 50; // candidates sent to Gemini; the caller keeps only the top few

// Job ads and job-board accounts: these match keywords but nobody has the problem.
const HIRING =
  /\b(we(?:'|’)?re hiring|we are hiring|now hiring|hiring[:!|]|urgent (?:hiring|requirement)|job (?:title|description|opening)|open (?:role|position)|vacanc(?:y|ies)|apply (?:now|here)|(?:send|share) (?:your )?(?:cv|resume)|c2c|w2|daily requirements?)(?!\w)/i;
const JOB_BOARD_NAME = /\b(jobs?|careers?|requirements?|recruit\w*|staffing)\b/i;

// Phrases that suggest the author is stuck, frustrated or asking for help.
const PROBLEM_SIGNALS = [
  /\b(struggl\w+|frustrat\w+|tired of|sick of|hate|nightmare|painful|killing us)\b/i,
  /\b(can(?:'|’)?t|cannot|unable to|no way to|too (?:long|much|slow))\b/i,
  /\b(anyone|anybody|does anyone|any (?:tips?|advice|recommendations?|suggestions?))\b/i,
  /\b(looking for|need(?:ed|s)? (?:a|an|help|some|someone|to)|help me|how (?:do|can|to|should) )/i,
  /\b(chasing|late|overdue|unpaid|stuck|wasting|spend(?:ing)? (?:hours|my|our))\b/i,
  /\?/,
];

type Post = { url?: string; text?: string; name?: string; headline?: string; postedAt?: unknown; isCompany?: boolean; profileUrl?: unknown };

async function runActor(actor: string, input: object, timeoutMs: number): Promise<any[]> {
  const res = await fetch(`https://api.apify.com/v2/acts/${actor}/run-sync-get-dataset-items`, {
    method: "POST",
    headers: { "Content-Type": "application/json", Authorization: `Bearer ${process.env.APIFY_TOKEN}` },
    body: JSON.stringify(input),
    signal: AbortSignal.timeout(timeoutMs),
  });
  if (!res.ok) throw new Error(`Apify ${actor} failed (${res.status}).`);
  const items = await res.json();
  return Array.isArray(items) ? items : [];
}

// Two LinkedIn post sources. In our tests yugenox found real people with the problem and
// data_pool mostly found advice and ads, but yugenox takes minutes and data_pool seconds.
const SOURCES: Record<string, (keywords: string[]) => Promise<Post[]>> = {
  yugenox: async (keywords) =>
    (await runActor("yugenox~linkedin-post-search", { searchQueries: keywords, maxPosts: POSTS_PER_KEYWORD, datePosted: "past-month" }, 280_000)).map(
      (p) => ({ url: p.postUrl, text: p.text, name: p.author, headline: p.authorHeadline ?? "", postedAt: p.postedAt, isCompany: p.authorType === "company", profileUrl: p.profileUrl })
    ),
  data_pool: async (keywords) =>
    (await runActor("data_pool~linkedin-post-scraper", { keywords, maxItems: POSTS_PER_KEYWORD, sortBy: "date_posted" }, 120_000)).map(
      (p) => ({ url: p.postUrl, text: p.text, name: p.author?.name, headline: p.author?.headline ?? "", postedAt: p.postedAtIso, isCompany: p.author?.type === "company", profileUrl: p.author?.profileUrl })
    ),
};

function toLeads(posts: Post[]): Lead[] {
  const seen = new Set<string>();
  const leads: Lead[] = [];
  for (const p of posts) {
    if (!p.text || !p.url || seen.has(p.url) || p.isCompany) continue;
    if (HIRING.test(p.text) || JOB_BOARD_NAME.test(p.name ?? "")) continue;
    seen.add(p.url);
    const when = new Date(p.postedAt as string | number);
    const profileUrl = cleanProfileUrl(p.profileUrl);
    leads.push({
      ...(profileUrl && { profileUrl }),
      name: p.name ?? "Unknown",
      headline: p.headline ?? "",
      post: p.text,
      url: p.url,
      postedAt: isNaN(when.getTime()) ? "" : when.toISOString().slice(0, 10),
    });
  }
  return leads.slice(0, MAX_LEADS);
}

// Without APIFY_TOKEN this returns the fake sample leads, so the app still runs.
// LEAD_SOURCE picks the main source; if it fails or finds nothing, the other one is tried.
export async function findLeads(input: SearchInput): Promise<{ leads: Lead[]; sample: boolean }> {
  if (!process.env.APIFY_TOKEN) return { leads: fakeLeads, sample: true };

  const main = process.env.LEAD_SOURCE === "data_pool" ? "data_pool" : DEFAULT_SOURCE;
  const order = [main, main === "yugenox" ? "data_pool" : "yugenox"];
  const keywords = input.keywords.map((k) => k.slice(0, 85));

  let lastError: unknown = null;
  for (const name of order) {
    try {
      const started = Date.now();
      const leads = toLeads(await SOURCES[name](keywords));
      console.log(`lead source ${name}: ${leads.length} usable posts in ${Math.round((Date.now() - started) / 1000)}s`);
      if (leads.length) return { leads, sample: false };
      console.error(`${name} returned no usable posts`);
    } catch (err) {
      lastError = err;
      console.error(err);
    }
  }
  if (lastError) throw lastError;
  return { leads: [], sample: false };
}

// Fit score 1 to 10: up to 4 points for keywords found in the post,
// up to 5 for sounding like a problem (2 per distinct signal).
export function scoreLead(lead: Lead, keywords: string[]): number {
  const text = lead.post.toLowerCase();
  const hits = keywords.filter((k) => text.includes(k.toLowerCase())).length;
  const keywordPoints = keywords.length ? Math.round((4 * hits) / keywords.length) : 0;
  const signals = PROBLEM_SIGNALS.filter((re) => re.test(lead.post)).length;
  return Math.min(10, 1 + keywordPoints + Math.min(5, signals * 2));
}
