import { NextResponse } from "next/server";
import { db } from "@/lib/db";
import { analyzeLeads, lastModelUsed } from "@/lib/analyzeLeads";
import { fixtureInput, fixtures } from "@/lib/scoreFixtures";

// Development only: checks Gemini's scoring against a small answer key (lib/scoreFixtures.ts).
export async function GET(req: Request) {
  if (process.env.NODE_ENV === "production") return NextResponse.json({ error: "Not available." }, { status: 404 });

  // ?job=<id>: re-score the leads of a finished search, to see how the prompt does on real posts.
  // ?model=<name> tries one specific model (it still falls back to the lighter one on errors).
  const model = new URL(req.url).searchParams.get("model") || undefined;
  const jobId = new URL(req.url).searchParams.get("job");
  if (jobId) {
    const row = await db.prepare("SELECT result FROM search_jobs WHERE id = ?").get(jobId) as { result: string | null } | undefined;
    const leads = row?.result ? (JSON.parse(row.result).leads as any[]) : [];
    if (!leads.length) return NextResponse.json({ error: "No finished job with leads for that id." }, { status: 404 });
    const rated = await analyzeLeads(leads, fixtureInput, model);
    return NextResponse.json({
      used: lastModelUsed(),
      rows: leads.map((l, i) => ({ name: l.name, before: l.score, now: rated?.[i]?.score, reason: rated?.[i]?.reason, post: String(l.post).replace(/\s+/g, " ").slice(0, 160) })),
    });
  }
  const started = Date.now();
  const rated = await analyzeLeads(fixtures.map((f) => f.lead), fixtureInput, model);
  if (!rated) return NextResponse.json({ error: "Gemini is not available (check GEMINI_API_KEY)." }, { status: 503 });
  const rows = fixtures.map((f, i) => {
    const score = rated[i]?.score ?? 0;
    const pass = f.expect === "high" ? score >= 7 : score <= 3;
    return { case: f.lead.name, expect: f.expect, why: f.why, score, pass, reason: rated[i]?.reason };
  });
  return NextResponse.json({ model: model ?? "default", used: lastModelUsed(), seconds: Math.round((Date.now() - started) / 100) / 10, passed: rows.filter((r) => r.pass).length, of: rows.length, rows });
}
