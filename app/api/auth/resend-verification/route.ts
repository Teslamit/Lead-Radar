import { NextResponse } from "next/server";
import { db } from "@/lib/db";
import { sendVerification, siteBase } from "@/lib/verification";

// Sends a fresh confirm link to an account that isn't confirmed yet. Used from the sign-in page,
// so it takes an email rather than a session. Always answers the same way, so it can't be used to
// find out which emails have accounts; sendVerification allows one email a minute per account.
export async function POST(req: Request) {
  const body = await req.json().catch(() => null);
  const email = String(body?.email ?? "").trim().toLowerCase().slice(0, 254);
  const reply = NextResponse.json({ ok: true, message: "If that account still needs confirming, we've sent a new link. Check your inbox." });
  if (!email) return reply;
  const user = (await db.prepare("SELECT id, email, email_verified FROM users WHERE email = ?").get(email)) as
    | { id: number; email: string; email_verified: number }
    | undefined;
  if (user && !user.email_verified) await sendVerification(user, siteBase(req));
  return reply;
}
