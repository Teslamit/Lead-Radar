import { NextResponse } from "next/server";
import { draftNote } from "@/lib/draftNote";
import { findLeads, scoreLead } from "@/lib/findLeads";
import type { LeadWithDraft, SearchInput } from "@/lib/types";

export async function POST(req: Request) {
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

  const input: SearchInput = { product, audience, keywords };
  const leads: LeadWithDraft[] = findLeads(input)
    .map((lead) => ({ ...lead, score: scoreLead(lead, keywords), draft: draftNote(lead, input) }))
    .sort((a, b) => b.score - a.score || b.postedAt.localeCompare(a.postedAt));

  return NextResponse.json({ leads });
}
