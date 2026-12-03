import { NextResponse } from "next/server";
import { getUser } from "@/lib/auth";
import { readJob } from "@/lib/jobs";

// The page calls this every few seconds while a search or sample is running.
export async function GET(_req: Request, ctx: { params: Promise<{ id: string }> }) {
  const { id } = await ctx.params;
  if (!/^[0-9a-f]{32}$/.test(id)) return NextResponse.json({ error: "Unknown search." }, { status: 404 });
  const user = await getUser();
  const job = await readJob(id, user?.id ?? null);
  if (!job) return NextResponse.json({ error: "Unknown search." }, { status: 404 });
  return NextResponse.json(job);
}
