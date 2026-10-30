import { createHash, randomBytes } from "node:crypto";
import { db } from "./db";
import { sendVerificationEmail } from "./email";

// Email checking: new accounts must confirm their address before running searches, which stops
// people making endless free accounts with made-up emails. It switches on by itself once real
// email is set up (RESEND_API_KEY); REQUIRE_EMAIL_VERIFICATION=true/false overrides that. It stays
// off until then because nobody could confirm an email that never arrives.
export const requireVerification = () =>
  process.env.REQUIRE_EMAIL_VERIFICATION ? process.env.REQUIRE_EMAIL_VERIFICATION === "true" : !!process.env.RESEND_API_KEY;

// The link must point at our own site, never at a host taken from the request.
export const siteBase = (req: Request) =>
  process.env.APP_URL || (process.env.NODE_ENV !== "production" ? new URL(req.url).origin : "");

const DAY = 24 * 60 * 60 * 1000;

// Emails a new confirm link. At most one a minute per account. Returns false if it was too soon.
export async function sendVerification(user: { id: number; email: string }, base: string): Promise<boolean> {
  const recent = db
    .prepare("SELECT 1 FROM email_verifications WHERE user_id = ? AND created_at > ?")
    .get(user.id, Date.now() - 60_000);
  if (recent) return false;
  if (!base) {
    console.error("APP_URL is not set; cannot build an email confirm link.");
    return false;
  }
  const token = randomBytes(32).toString("hex");
  db.prepare("DELETE FROM email_verifications WHERE user_id = ?").run(user.id);
  db.prepare("INSERT INTO email_verifications (token_hash, user_id, created_at, expires_at) VALUES (?, ?, ?, ?)").run(
    createHash("sha256").update(token).digest("hex"),
    user.id,
    Date.now(),
    Date.now() + DAY
  );
  sendVerificationEmail(user.email, `${base}/api/auth/verify?token=${token}`).catch((err) => console.error(err));
  return true;
}

export function confirmToken(token: string): boolean {
  const hash = createHash("sha256").update(token).digest("hex");
  const row = db
    .prepare("SELECT user_id FROM email_verifications WHERE token_hash = ? AND expires_at > ?")
    .get(hash, Date.now()) as { user_id: number } | undefined;
  if (!row) return false;
  db.prepare("UPDATE users SET email_verified = 1 WHERE id = ?").run(row.user_id);
  db.prepare("DELETE FROM email_verifications WHERE user_id = ?").run(row.user_id);
  return true;
}
