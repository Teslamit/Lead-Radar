import { createHash, randomBytes } from "node:crypto";
import { db } from "./db";
import { sendVerificationEmail } from "./email";

// Email confirmation is switched OFF for now: sign-up signs the person straight in and every
// account counts as confirmed (the database keeps the real value). Set EMAIL_CONFIRMATION=on to
// turn it back on: then sign-up sends a link, and sign-in refuses an account until it is opened
// (app/api/auth/login). In development with no RESEND_API_KEY the link is printed in the server
// log instead of emailed.
export const confirmationRequired = () => process.env.EMAIL_CONFIRMATION === "on";

// The link must point at our own site, never at a host taken from the request.
export const siteBase = (req: Request) =>
  process.env.APP_URL || (process.env.NODE_ENV !== "production" ? new URL(req.url).origin : "");

const DAY = 24 * 60 * 60 * 1000;
const sha256 = (s: string) => createHash("sha256").update(s).digest("hex");

// Emails a new confirm link. At most one a minute per account.
export async function sendVerification(user: { id: number; email: string }, base: string): Promise<"sent" | "too-soon" | "failed"> {
  const recent = await db
    .prepare("SELECT 1 FROM email_verifications WHERE user_id = ? AND created_at > ?")
    .get(user.id, Date.now() - 60_000);
  if (recent) return "too-soon";
  if (!base) {
    console.error("APP_URL is not set; cannot build an email confirm link.");
    return "failed";
  }
  const token = randomBytes(32).toString("hex");
  await db.prepare("DELETE FROM email_verifications WHERE user_id = ?").run(user.id);
  await db.prepare("INSERT INTO email_verifications (token_hash, user_id, created_at, expires_at) VALUES (?, ?, ?, ?)").run(
    sha256(token),
    user.id,
    Date.now(),
    Date.now() + DAY
  );
  try {
    // Awaited: on Vercel, work left running after the reply can be cut off.
    await sendVerificationEmail(user.email, `${base}/api/auth/verify?token=${token}`);
    return "sent";
  } catch (err) {
    console.error(err);
    return "failed";
  }
}

// Confirms the account. The link keeps working until it expires, because some email
// scanners open links before the person does; confirming twice is harmless.
export async function confirmToken(token: string): Promise<boolean> {
  const row = (await db
    .prepare("SELECT user_id FROM email_verifications WHERE token_hash = ? AND expires_at > ?")
    .get(sha256(token), Date.now())) as { user_id: number } | undefined;
  if (!row) return false;
  await db.prepare("UPDATE users SET email_verified = 1 WHERE id = ?").run(row.user_id);
  return true;
}
