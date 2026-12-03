import { NextResponse } from "next/server";
import { getUser } from "@/lib/auth";
import { isPaid, UPGRADE_ERROR } from "@/lib/plans";
import { FOLLOW_UP_DAYS, STATUSES, type Status } from "@/lib/savedLeads";
import { remove, update } from "@/lib/savedLeadsStore";

type Ctx = { params: Promise<{ id: string }> };

async function owner(ctx: Ctx) {
  const { id } = await ctx.params;
  const user = await getUser();
  if (!user) return { error: NextResponse.json({ error: "Sign in first." }, { status: 401 }) };
  if (!user.email_verified) {
    return { error: NextResponse.json({ error: "Please confirm your email address first.", needsVerification: true }, { status: 403 }) };
  }
  if (!isPaid(user.plan)) return { error: NextResponse.json({ error: UPGRADE_ERROR, upgrade: true }, { status: 402 }) };
  if (!/^\d{1,12}$/.test(id)) return { error: NextResponse.json({ error: "Unknown lead." }, { status: 404 }) };
  return { user, id: Number(id) };
}

// Edits status, note, list, draft or follow-up reminder of one saved lead (only the person's own).
// followUpDays: 0 clears the reminder, otherwise it is due that many days from now.
export async function PATCH(req: Request, ctx: Ctx) {
  const { user, id, error } = await owner(ctx);
  if (!user) return error;
  const body = await req.json().catch(() => null);
  if (body?.status !== undefined && !STATUSES.includes(body.status as Status)) {
    return NextResponse.json({ error: "Unknown status." }, { status: 400 });
  }
  if (body?.followUpDays !== undefined && !FOLLOW_UP_DAYS.includes(Number(body.followUpDays))) {
    return NextResponse.json({ error: "Unknown follow-up time." }, { status: 400 });
  }
  const lead = await update(user.id, id, {
    status: body?.status,
    note: body?.note,
    list: body?.list,
    draft: body?.draft,
    followUpDays: body?.followUpDays === undefined ? undefined : Number(body.followUpDays),
  });
  if (!lead) return NextResponse.json({ error: "Unknown lead." }, { status: 404 });
  return NextResponse.json({ lead });
}

export async function DELETE(_req: Request, ctx: Ctx) {
  const { user, id, error } = await owner(ctx);
  if (!user) return error;
  if (!(await remove(user.id, id))) return NextResponse.json({ error: "Unknown lead." }, { status: 404 });
  return NextResponse.json({ ok: true });
}
