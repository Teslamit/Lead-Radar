import { NextResponse } from "next/server";
import { getUser } from "@/lib/auth";
import { db } from "@/lib/db";

// Account settings the person can change themselves: { reminderEmails: boolean }.
export async function POST(req: Request) {
  const user = await getUser();
  if (!user) return NextResponse.json({ error: "Sign in first." }, { status: 401 });
  const body = await req.json().catch(() => null);
  if (typeof body?.reminderEmails !== "boolean") return NextResponse.json({ error: "Nothing to change." }, { status: 400 });
  await db.prepare("UPDATE users SET reminder_emails = ? WHERE id = ?").run(body.reminderEmails ? 1 : 0, user.id);
  return NextResponse.json({ ok: true, reminderEmails: body.reminderEmails });
}
