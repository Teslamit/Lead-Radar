import { NextResponse } from "next/server";
import { getUser } from "@/lib/auth";
import { db } from "@/lib/db";
import { clientIp } from "@/lib/loginLimit";
import { runSearch } from "@/lib/runSearch";
import { startJob } from "@/lib/jobs";
import { requireVerification } from "@/lib/verification";
import { reserveSample, sampleUsageFor } from "@/lib/usage";

// The free sample. Visitors need no account but must give an email (which we keep);
// each email gets SAMPLE_TRIES tries. Signed-in users use their account's monthly
// sample allowance instead (Free 2, Starter 5, Pro 10, see lib/plans.ts) and need no
// email. Every try shows ONE lead and costs real money (Apify + Gemini), so there are
// also caps per IP address and per day overall.
const SAMPLE_TRIES = 2;
const PER_IP_PER_DAY = 5;
const DAY = 24 * 60 * 60 * 1000;
const dailyCap = () => Number(process.env.SAMPLE_DAILY_CAP) || 100;

export async function POST(req: Request) {
  const user = await getUser();
  if (user && requireVerification() && !user.email_verified) {
    return NextResponse.json(
      { error: "Please confirm your email address first. We sent you a link.", needsVerification: true },
      { status: 403 }
    );
  }
  const body = await req.json().catch(() => null);
  const email = String(body?.email ?? "").trim().toLowerCase();
  const product = String(body?.product ?? "").trim();
  const audience = String(body?.audience ?? "").trim();
  const keywords = String(body?.keywords ?? "")
    .split(",")
    .map((k) => k.trim())
    .filter(Boolean)
    .slice(0, 5);

  if (!user && (email.length > 254 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email))) {
    return NextResponse.json({ error: "Enter a valid email address." }, { status: 400 });
  }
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
  db.prepare("DELETE FROM sample_attempts WHERE at <= ?").run(now - DAY);
  const count = (sql: string, ...args: (string | number)[]) =>
    (db.prepare(sql).get(...args) as { c: number }).c;

  if (count("SELECT COUNT(*) AS c FROM sample_attempts WHERE at > ?", now - DAY) >= dailyCap()) {
    return NextResponse.json(
      { error: "Samples are very busy today. Please try again tomorrow." },
      { status: 503 }
    );
  }
  if (count("SELECT COUNT(*) AS c FROM sample_attempts WHERE ip = ? AND at > ?", ip, now - DAY) >= PER_IP_PER_DAY) {
    return NextResponse.json(
      { error: "That's a lot of samples from one place today. Please try again tomorrow." },
      { status: 429 }
    );
  }

  // Take one try. Atomic, so two clicks at once can't get an extra one.
  if (user) {
    if (!reserveSample(user)) {
      return NextResponse.json(
        { error: "You've used this month's samples. Run a full search above, or choose a plan for more.", limitReached: true, triesLeft: 0 },
        { status: 403 }
      );
    }
  } else {
    db.prepare("INSERT OR IGNORE INTO sample_signups (email, tries, first_at, last_at) VALUES (?, 0, ?, ?)").run(email, now, now);
    const taken = db
      .prepare("UPDATE sample_signups SET tries = tries + 1, last_at = ? WHERE email = ? AND tries < ?")
      .run(now, email, SAMPLE_TRIES);
    if (taken.changes !== 1) {
      return NextResponse.json(
        { error: "You've used your free samples. Create a free account to keep going.", limitReached: true, triesLeft: 0 },
        { status: 403 }
      );
    }
  }
  db.prepare("INSERT INTO sample_attempts (ip, at) VALUES (?, ?)").run(ip, now);

  const input = { product, audience, keywords };
  const refund = user ? ({ type: "sample", userId: user.id } as const) : ({ type: "email", email } as const);
  const jobId = startJob("sample", user?.id ?? null, refund, async (setStage) => {
    const result = await runSearch(input, setStage);
    let triesLeft: number;
    if (user) {
      triesLeft = sampleUsageFor(user).left;
    } else {
      const row = db.prepare("SELECT tries FROM sample_signups WHERE email = ?").get(email) as { tries: number };
      triesLeft = Math.max(0, SAMPLE_TRIES - row.tries);
    }
    return { lead: result.leads[0] ?? null, total: result.leads.length, sample: result.sample, triesLeft };
  });
  return NextResponse.json({ jobId }, { status: 202 });
}
