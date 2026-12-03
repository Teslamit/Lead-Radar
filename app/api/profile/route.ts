import { NextResponse } from "next/server";
import { getUser } from "@/lib/auth";
import { db } from "@/lib/db";
import { isPaid, UPGRADE_ERROR } from "@/lib/plans";
import { clientIp } from "@/lib/loginLimit";
import { checkSiteUrl, profileFromSite, SiteError } from "@/lib/siteProfile";

// "Fill from my website": reads one public page and drafts the three boxes. A paid feature (signed in,
// paid plan). It is also limited per IP address and per day overall, because each use costs
// a little Gemini quota. IP addresses are kept for the 24-hour window only (the Privacy page says so).
const PER_IP_PER_DAY = 10;
const DAILY_CAP = 500;
const DAY = 24 * 60 * 60 * 1000;

export const maxDuration = 60;

export async function POST(req: Request) {
  const user = await getUser();
  if (!user) return NextResponse.json({ error: "Sign in first." }, { status: 401 });
  if (!isPaid(user.plan)) return NextResponse.json({ error: UPGRADE_ERROR, upgrade: true }, { status: 402 });
  const body = await req.json().catch(() => null);
  let url: URL;
  try {
    url = checkSiteUrl(String(body?.url ?? "")); // refuses anything that isn't a public website, before any work is done
  } catch (err) {
    return NextResponse.json({ error: err instanceof SiteError ? err.message : "That doesn't look like a website address." }, { status: 400 });
  }
  if (!process.env.GEMINI_API_KEY) {
    return NextResponse.json({ error: "Filling from a website isn't available right now. Please fill in the boxes yourself." }, { status: 503 });
  }

  const now = Date.now();
  const ip = clientIp(req);
  await db.prepare("DELETE FROM site_reads WHERE at <= ?").run(now - DAY);
  const count = async (sql: string, ...args: (string | number)[]) => (await db.prepare(sql).get(...args) as { c: number }).c;
  if ((await count("SELECT COUNT(*) AS c FROM site_reads WHERE at > ?", now - DAY)) >= DAILY_CAP) {
    return NextResponse.json({ error: "This is very busy today. Please fill in the boxes yourself, or try again tomorrow." }, { status: 503 });
  }
  if ((await count("SELECT COUNT(*) AS c FROM site_reads WHERE ip = ? AND at > ?", ip, now - DAY)) >= PER_IP_PER_DAY) {
    return NextResponse.json({ error: "That's a lot of website reads from one place today. Please try again tomorrow." }, { status: 429 });
  }
  await db.prepare("INSERT INTO site_reads (ip, at) VALUES (?, ?)").run(ip, now);

  try {
    return NextResponse.json(await profileFromSite(url));
  } catch (err) {
    if (err instanceof SiteError) return NextResponse.json({ error: err.message }, { status: err.status });
    console.error(err);
    return NextResponse.json({ error: "Something went wrong reading that page. Please fill in the boxes yourself." }, { status: 500 });
  }
}
