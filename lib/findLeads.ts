import { fakeLeads, fakeRedditLeads } from "./fakeLeads";
import { cleanProfileUrl, redditProfileUrl, type Lead, type LeadSource, type SearchInput } from "./types";

const DEFAULT_SOURCE = "yugenox"; // main LinkedIn post source (see SOURCES below)
// Posts asked for per keyword. Tested 2026-10 with the yugenox source: 5 per keyword gave only 3 to 4
// usable leads in ~105 s; 10 per keyword gave ~22 in ~260 s. Too few leads is worse than a slower
// search, so the default is 10. Override with POSTS_PER_KEYWORD in .env.local.
const POSTS_PER_KEYWORD = Number(process.env.POSTS_PER_KEYWORD) || 10;
// Reddit: newest posts read per community (at most 3 communities). Apify charges about $0.004 a post
// plus a $0.02 start fee, so 8 per community is at most about $0.12 a search.
const POSTS_PER_COMMUNITY = Number(process.env.POSTS_PER_COMMUNITY) || 8;
const MAX_LEADS = 50; // LinkedIn candidates sent to Gemini; the caller keeps only the top few
const MAX_LINKEDIN_WITH_REDDIT = 40; // when Reddit posts come too, so one Gemini call stays small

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

type Post = {
  url?: string;
  text?: string;
  name?: string;
  headline?: string;
  postedAt?: unknown;
  isCompany?: boolean;
  profileUrl?: unknown;
  source?: LeadSource;
};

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

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));
const decode = (s: string) =>
  s
    .replace(/&#32;/g, " ")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
    .replace(/&#(\d+);/g, (_, n) => String.fromCharCode(Number(n)))
    .replace(/&amp;/g, "&");
// Reddit pages end with "submitted by /u/name [link] [comments]": that is page furniture, not the post.
const tidy = (s: string) => decode(s).replace(/\s*submitted by\s+\/u\/\S+\s*\[link\]\s*\[comments\]\s*$/i, "").trim();

// Reads the newest posts of the named Reddit communities straight from their pages. In our 2026-10 test
// this found real leads where Reddit's keyword search returned unrelated posts. It uses Apify's async
// runs with a hard price cap (Apify stops the run there) and a time limit, because a slow sync run once
// returned an error even though the work carried on and was charged.
async function redditPosts(communities: string[]): Promise<Post[]> {
  if (!communities.length) return [];
  const headers = { "Content-Type": "application/json", Authorization: `Bearer ${process.env.APIFY_TOKEN}` };
  const maxItems = POSTS_PER_COMMUNITY * communities.length;
  const cap = (0.02 + 0.004 * maxItems + 0.03).toFixed(2); // start fee + posts + a little margin
  const input = {
    startUrls: communities.map((c) => ({ url: `https://www.reddit.com/r/${c}/new/` })),
    skipComments: true,
    maxItems,
    maxPostCount: POSTS_PER_COMMUNITY,
    proxy: { useApifyProxy: true },
  };
  const start = await fetch(`https://api.apify.com/v2/acts/trudax~reddit-scraper-lite/runs?memory=1024&timeout=150&maxTotalChargeUsd=${cap}`, {
    method: "POST",
    headers,
    body: JSON.stringify(input),
    signal: AbortSignal.timeout(30_000),
  });
  if (!start.ok) throw new Error(`Apify Reddit run could not start (${start.status}).`);
  let run = (await start.json()).data;

  const deadline = Date.now() + 180_000;
  while (["READY", "RUNNING"].includes(run?.status) && Date.now() < deadline) {
    await sleep(3000);
    const poll = await fetch(`https://api.apify.com/v2/actor-runs/${run.id}`, { headers, signal: AbortSignal.timeout(30_000) });
    if (poll.ok) run = (await poll.json()).data;
  }
  if (["FAILED", "ABORTED"].includes(run?.status)) throw new Error(`Apify Reddit run ${String(run.status).toLowerCase()}.`);

  // a run that hit its time or price limit still keeps what it collected
  const res = await fetch(`https://api.apify.com/v2/datasets/${run.defaultDatasetId}/items?clean=true&limit=500`, {
    headers,
    signal: AbortSignal.timeout(30_000),
  });
  const items: any[] = res.ok ? await res.json() : [];
  return items
    .filter((p) => p?.dataType === "post" && p.username !== "AutoModerator" && !p.over18)
    .map((p) => {
      const community = String(p.communityName ?? p.parsedCommunityName ?? "").replace(/^r\//i, "");
      return {
        url: p.url,
        text: tidy([p.title, p.body].filter(Boolean).join("\n\n")).replace(/^\[(removed|deleted)\]$/i, ""),
        name: p.username ? `u/${p.username}` : "Unknown",
        headline: community ? `r/${community}` : "",
        postedAt: p.createdAt,
        profileUrl: redditProfileUrl(p.username),
        source: "reddit" as const,
      };
    });
}

function toLeads(posts: Post[], max: number): Lead[] {
  const seen = new Set<string>();
  const leads: Lead[] = [];
  for (const p of posts) {
    // very short posts (a title like "Help?") give the scorer nothing to go on
    if (!p.text || p.text.length < 40 || !p.url || seen.has(p.url) || p.isCompany) continue;
    if (HIRING.test(p.text) || JOB_BOARD_NAME.test(p.name ?? "")) continue;
    seen.add(p.url);
    const when = new Date(p.postedAt as string | number);
    const profileUrl = cleanProfileUrl(p.profileUrl);
    leads.push({
      ...(profileUrl && { profileUrl }),
      ...(p.source === "reddit" && { source: "reddit" as const }),
      name: p.name ?? "Unknown",
      headline: p.headline ?? "",
      post: p.text,
      url: p.url,
      postedAt: isNaN(when.getTime()) ? "" : when.toISOString().slice(0, 10),
    });
  }
  return leads.slice(0, max);
}

// LinkedIn: LEAD_SOURCE picks the main source. If it fails or finds fewer than ENOUGH posts, the other
// one is tried too and the posts are combined. (On 2026-12-03 yugenox hit a Google bot check and
// returned only 1 or 2 posts per search, so "only when it finds nothing" was not enough.)
const ENOUGH = 10;
async function linkedinLeads(keywords: string[], max: number): Promise<Lead[]> {
  const main = process.env.LEAD_SOURCE === "data_pool" ? "data_pool" : DEFAULT_SOURCE;
  const order = [main, main === "yugenox" ? "data_pool" : "yugenox"];
  const posts: Post[] = [];
  let lastError: unknown = null;
  for (const name of order) {
    try {
      const started = Date.now();
      const found = await SOURCES[name](keywords);
      posts.push(...found);
      console.log(`lead source ${name}: ${toLeads(found, max).length} usable posts in ${Math.round((Date.now() - started) / 1000)}s`);
    } catch (err) {
      lastError = err;
      console.error(err);
    }
    if (toLeads(posts, max).length >= ENOUGH) break;
  }
  const leads = toLeads(posts, max); // also drops a post both sources returned
  if (!leads.length && lastError) throw lastError;
  return leads;
}

async function redditLeads(communities: string[]): Promise<Lead[]> {
  const started = Date.now();
  const leads = toLeads(await redditPosts(communities), POSTS_PER_COMMUNITY * communities.length);
  console.log(`lead source reddit (${communities.join(", ")}): ${leads.length} usable posts in ${Math.round((Date.now() - started) / 1000)}s`);
  return leads;
}

// Searches LinkedIn by keyword and, when communities are given, reads their newest Reddit posts at the
// same time. If one source fails, the other's leads are still returned; it throws only if all failed.
// Without APIFY_TOKEN this returns the fake sample leads, so the app still runs.
export async function findLeads(input: SearchInput): Promise<{ leads: Lead[]; sample: boolean }> {
  const communities = input.communities ?? [];
  if (!process.env.APIFY_TOKEN) return { leads: communities.length ? [...fakeLeads, ...fakeRedditLeads] : fakeLeads, sample: true };

  const keywords = input.keywords.map((k) => k.slice(0, 85));
  const [linkedin, reddit] = await Promise.allSettled([
    linkedinLeads(keywords, communities.length ? MAX_LINKEDIN_WITH_REDDIT : MAX_LEADS),
    redditLeads(communities),
  ]);
  if (reddit.status === "rejected") console.error(reddit.reason);
  const leads = [...(linkedin.status === "fulfilled" ? linkedin.value : []), ...(reddit.status === "fulfilled" ? reddit.value : [])];
  if (!leads.length && linkedin.status === "rejected") throw linkedin.reason;
  if (!leads.length && reddit.status === "rejected") throw reddit.reason;
  return { leads, sample: false };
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
