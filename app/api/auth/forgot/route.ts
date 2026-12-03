import { createHash, randomBytes } from "node:crypto";
import { after, NextResponse } from "next/server";
import { db } from "@/lib/db";
import { sendResetEmail } from "@/lib/email";

const HOUR = 60 * 60 * 1000;
const sha256 = (s: string) => createHash("sha256").update(s).digest("hex");

// Always answers the same way, so it can't be used to find out which emails have accounts.
export async function POST(req: Request) {
  const body = await req.json().catch(() => null);
  const email = String(body?.email ?? "").trim().toLowerCase();
  const reply = NextResponse.json({ ok: true, message: "If that email has an account, we've sent a reset link." });
  if (!email || email.length > 254) return reply;

  const user = await db.prepare("SELECT id FROM users WHERE email = ?").get(email) as { id: number } | undefined;
  if (!user) return reply;

  // At most one link a minute per account.
  const recent = await db
    .prepare("SELECT 1 FROM password_resets WHERE user_id = ? AND created_at > ?")
    .get(user.id, Date.now() - 60_000);
  if (recent) return reply;

  const token = randomBytes(32).toString("hex");
  await db.prepare("DELETE FROM password_resets WHERE user_id = ?").run(user.id);
  await db.prepare("INSERT INTO password_resets (token_hash, user_id, created_at, expires_at) VALUES (?, ?, ?, ?)").run(
    sha256(token),
    user.id,
    Date.now(),
    Date.now() + HOUR
  );

  // The link must point at our own site, never at a host taken from the request.
  const base = process.env.APP_URL || (process.env.NODE_ENV !== "production" ? new URL(req.url).origin : "");
  if (!base) {
    console.error("APP_URL is not set; cannot build a password reset link.");
    return reply;
  }
  // Sent after the reply, so the reply takes the same time whether or not the account exists.
  after(() => sendResetEmail(email, `${base}/login?reset=${token}`).catch((err) => console.error(err)));
  return reply;
}
