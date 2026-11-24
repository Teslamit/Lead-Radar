import { NextResponse } from "next/server";
import { getUser } from "@/lib/auth";
import { requireVerification } from "@/lib/verification";
import { STATUSES, type Status } from "@/lib/savedLeads";
import { remove, update } from "@/lib/savedLeadsStore";

type Ctx = { params: Promise<{ id: string }> };

async function owner(ctx: Ctx) {
  const { id } = await ctx.params;
  const user = await getUser();
  if (!user) return { error: NextResponse.json({ error: "Sign in first." }, { status: 401 }) };
  if (requireVerification() && !user.email_verified) {
    return { error: NextResponse.json({ error: "Please confirm your email address first.", needsVerification: true }, { status: 403 }) };
  }
  if (!/^\d{1,12}$/.test(id)) return { error: NextResponse.json({ error: "Unknown lead." }, { status: 404 }) };
  return { user, id: Number(id) };
}

// Edits status, note, list or draft of one saved lead (only the person's own).
export async function PATCH(req: Request, ctx: Ctx) {
  const { user, id, error } = await owner(ctx);
  if (!user) return error;
  const body = await req.json().catch(() => null);
  if (body?.status !== undefined && !STATUSES.includes(body.status as Status)) {
    return NextResponse.json({ error: "Unknown status." }, { status: 400 });
  }
  const lead = update(user.id, id, { status: body?.status, note: body?.note, list: body?.list, draft: body?.draft });
  if (!lead) return NextResponse.json({ error: "Unknown lead." }, { status: 404 });
  return NextResponse.json({ lead });
}

export async function DELETE(_req: Request, ctx: Ctx) {
  const { user, id, error } = await owner(ctx);
  if (!user) return error;
  if (!remove(user.id, id)) return NextResponse.json({ error: "Unknown lead." }, { status: 404 });
  return NextResponse.json({ ok: true });
}
