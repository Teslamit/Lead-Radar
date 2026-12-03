import { NextResponse } from "next/server";
import { getUser } from "@/lib/auth";
import { runSearch } from "@/lib/runSearch";
import { startJob } from "@/lib/jobs";
import { isPaid, UPGRADE_ERROR } from "@/lib/plans";
import { reserveSearch, usageFor } from "@/lib/usage";
import { cleanCommunities, type SearchInput } from "@/lib/types";

const SHOW_TOP = 10;

// A search can take a few minutes; it keeps running after the reply (see lib/jobs.ts).
export const maxDuration = 300;

export async function POST(req: Request) {
  const user = await getUser();
  if (!user) return NextResponse.json({ error: "Sign in to search." }, { status: 401 });
  if (!user.email_verified) {
    return NextResponse.json(
      { error: "Please confirm your email address first. We sent you a link.", needsVerification: true },
      { status: 403 }
    );
  }
  // Full searches are a paid feature; Free accounts get samples (/api/sample).
  if (!isPaid(user.plan)) return NextResponse.json({ error: UPGRADE_ERROR, upgrade: true, limitReached: true }, { status: 402 });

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

  if (!(await reserveSearch(user))) {
    return NextResponse.json(
      { error: "You've used all your searches. Choose a plan to keep going.", limitReached: true },
      { status: 402 }
    );
  }

  // optional: Reddit communities whose newest posts are read too (invalid names are dropped)
  const input: SearchInput = { product, audience, keywords, communities: cleanCommunities(body?.communities) };
  // The search can take minutes, so it runs as a background job and the page checks on it.
  const jobId = await startJob("search", user.id, { type: "search", userId: user.id }, async (setStage) => {
    const result = await runSearch(input, setStage);
    return {
      leads: result.leads.slice(0, SHOW_TOP),
      sample: result.sample,
      total: result.leads.length,
      left: (await usageFor(user)).left,
    };
  });
  return NextResponse.json({ jobId }, { status: 202 });
}
