import { NextResponse } from "next/server";
import { getUser } from "@/lib/auth";
import { db } from "@/lib/db";
import { clientIp } from "@/lib/loginLimit";
import { runSearch } from "@/lib/runSearch";
import { startJob } from "@/lib/jobs";
import { reserveSample, sampleUsageFor } from "@/lib/usage";
import { cleanCommunities } from "@/lib/types";

// The free sample, for signed-in accounts with a confirmed email (visitors create a free account
// first). Each plan has a monthly sample allowance (Free 2, Starter 5, Pro 10, see lib/plans.ts).
// Every try shows ONE lead and costs real money (Apify + Gemini), so there are also caps per
// IP address and per day overall.
const PER_IP_PER_DAY = 5;
const DAY = 24 * 60 * 60 * 1000;
const dailyCap = () => Number(process.env.SAMPLE_DAILY_CAP) || 100;

export const maxDuration = 300;

export async function POST(req: Request) {
  const user = await getUser();
  if (!user) {
    return NextResponse.json({ error: "Create a free account (or sign in) to run a free sample.", signIn: true }, { status: 401 });
  }
  if (!user.email_verified) {
    return NextResponse.json(
      { error: "Please confirm your email address first. We sent you a link.", needsVerification: true },
      { status: 403 }
    );
  }
  const body = await req.json().catch(() => null);
  const product = String(body?.product ?? "").trim();
  const audience = String(body?.audience ?? "").trim();
  const keywords = String(body?.keywords ?? "")
    .split(",")
    .map((k) => k.trim())
    .filter(Boolean)
    .slice(0, 5);

  if (!product || !audience || keywords.length === 0) {
    return NextResponse.json(
      { error: "Fill in what your product does, who it's for, and at least one keyword." },
      { status: 400 }
    );
  }
  if (product.length > 500 || audience.length > 500) {
    return NextResponse.json({ error: "Please keep each box under 500 characters." }, { status: 400 });
  }

  const now = Date.now();
  const ip = clientIp(req);
  // IP addresses are only kept for the 24-hour window (the Privacy page says so).
  await db.prepare("DELETE FROM sample_attempts WHERE at <= ?").run(now - DAY);
  const count = async (sql: string, ...args: (string | number)[]) =>
    (await db.prepare(sql).get(...args) as { c: number }).c;

  if ((await count("SELECT COUNT(*) AS c FROM sample_attempts WHERE at > ?", now - DAY)) >= dailyCap()) {
    return NextResponse.json(
      { error: "Samples are very busy today. Please try again tomorrow." },
      { status: 503 }
    );
  }
  if ((await count("SELECT COUNT(*) AS c FROM sample_attempts WHERE ip = ? AND at > ?", ip, now - DAY)) >= PER_IP_PER_DAY) {
    return NextResponse.json(
      { error: "That's a lot of samples from one place today. Please try again tomorrow." },
      { status: 429 }
    );
  }

  // Take one try. Atomic, so two clicks at once can't get an extra one.
  if (!(await reserveSample(user))) {
    return NextResponse.json(
      { error: "You've used this month's free samples. Upgrade for full searches with your top 10 leads.", limitReached: true, triesLeft: 0 },
      { status: 403 }
    );
  }
  await db.prepare("INSERT INTO sample_attempts (ip, at) VALUES (?, ?)").run(ip, now);

  const input = { product, audience, keywords, communities: cleanCommunities(body?.communities) };
  const jobId = await startJob("sample", user.id, { type: "sample", userId: user.id }, async (setStage) => {
    const result = await runSearch(input, setStage);
    const triesLeft = (await sampleUsageFor(user)).left;
    return { lead: result.leads[0] ?? null, total: result.leads.length, sample: result.sample, triesLeft };
  });
  return NextResponse.json({ jobId }, { status: 202 });
}
