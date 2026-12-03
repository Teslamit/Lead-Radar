import { NextResponse } from "next/server";
import { endSession, getUser, verifyPassword } from "@/lib/auth";
import { db } from "@/lib/db";

// Lets someone delete their own account and everything we keep about it. They must type their
// password again. A paid plan has to be cancelled first, because deleting here cannot stop Razorpay
// from charging them.
export async function POST(req: Request) {
  const user = await getUser();
  if (!user) return NextResponse.json({ error: "Sign in first." }, { status: 401 });

  const body = await req.json().catch(() => null);
  const row = await db.prepare("SELECT password_hash FROM users WHERE id = ?").get(user.id) as { password_hash: string };
  if (!verifyPassword(String(body?.password ?? ""), row.password_hash)) {
    return NextResponse.json({ error: "That password isn't right." }, { status: 401 });
  }
  if (user.plan !== "free") {
    return NextResponse.json(
      { error: "You have a paid plan. Please cancel your subscription first (Cancel plan, under Account settings) so you aren't charged again, then delete your account." },
      { status: 409 }
    );
  }

  try {
    await db.transaction(async (tx) => {
      await tx.prepare("DELETE FROM search_jobs WHERE user_id = ?").run(user.id);
      await tx.prepare("DELETE FROM sample_signups WHERE email = ?").run(user.email);
      await tx.prepare("DELETE FROM waitlist WHERE email = ?").run(user.email);
      await tx.prepare("DELETE FROM login_failures WHERE email = ?").run(user.email);
      // Deleted one by one, not left to ON DELETE CASCADE: a hosted database connection
      // may not have foreign keys switched on.
      for (const table of ["sessions", "usage", "password_resets", "email_verifications", "saved_leads"]) {
        await tx.prepare(`DELETE FROM ${table} WHERE user_id = ?`).run(user.id);
      }
      await tx.prepare("DELETE FROM users WHERE id = ?").run(user.id);
    });
  } catch (err) {
    console.error(err);
    return NextResponse.json({ error: "Something went wrong. Please try again." }, { status: 500 });
  }
  await endSession();
  return NextResponse.json({ ok: true });
}
