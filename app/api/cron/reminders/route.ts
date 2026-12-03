import { NextResponse } from "next/server";
import { db } from "@/lib/db";
import { sendReminderEmail } from "@/lib/email";
import { isPaid, plans } from "@/lib/plans";
import { confirmationRequired } from "@/lib/verification";

// Daily follow-up reminder emails, run by Vercel Cron (vercel.json). Vercel sends
// "Authorization: Bearer <CRON_SECRET>", so nobody else can trigger it. Each paid account with
// reminder emails on gets at most one email listing the leads that are due and not emailed
// about yet. The email names the leads only; the drafts stay in the dashboard.
export const maxDuration = 60;

export async function GET(req: Request) {
  const secret = process.env.CRON_SECRET;
  if (!secret || req.headers.get("authorization") !== `Bearer ${secret}`) {
    return NextResponse.json({ error: "Not allowed." }, { status: 401 });
  }
  const base = process.env.APP_URL;
  if (!base) return NextResponse.json({ error: "APP_URL is not set." }, { status: 500 });

  const now = Date.now();
  const paid = plans.filter((p) => isPaid(p.id)).map((p) => p.id);
  const rows = (await db
    .prepare(
      `SELECT u.id AS user_id, u.email, l.id, l.name
       FROM saved_leads l JOIN users u ON u.id = l.user_id
       WHERE l.status = 'contacted' AND l.follow_up_at IS NOT NULL AND l.follow_up_at <= ?
         AND (l.reminded_at IS NULL OR l.reminded_at < l.follow_up_at)
         AND u.reminder_emails = 1 ${confirmationRequired() ? "AND u.email_verified = 1" : ""} AND u.plan IN (${paid.map(() => "?").join(", ")})
         AND (u.plan_until IS NULL OR u.plan_until > ?)
       ORDER BY u.id, l.follow_up_at
       LIMIT 2000`
    )
    .all(now, ...paid, now)) as { user_id: number; email: string; id: number; name: string }[];

  const byUser = new Map<number, { email: string; ids: number[]; names: string[] }>();
  for (const r of rows) {
    const u = byUser.get(r.user_id) ?? { email: r.email, ids: [], names: [] };
    u.ids.push(r.id);
    u.names.push(r.name);
    byUser.set(r.user_id, u);
  }

  let sent = 0;
  for (const [userId, u] of byUser) {
    try {
      await sendReminderEmail(u.email, u.names, `${base}/dashboard#saved`);
      // Marked only after the email went out, so a failed send is tried again tomorrow.
      await db
        .prepare(`UPDATE saved_leads SET reminded_at = ? WHERE user_id = ? AND id IN (${u.ids.map(() => "?").join(", ")})`)
        .run(now, userId, ...u.ids);
      sent++;
    } catch (err) {
      console.error("Reminder email failed", err);
    }
  }
  return NextResponse.json({ ok: true, emails: sent });
}
