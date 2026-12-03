import { createHash, randomBytes, scryptSync, timingSafeEqual } from "node:crypto";
import { cookies } from "next/headers";
import { db, type User } from "./db";
import { confirmationRequired } from "./verification";

const COOKIE = "lr_session";
const SESSION_DAYS = 30;

const sha256 = (s: string) => createHash("sha256").update(s).digest("hex");

export function hashPassword(password: string): string {
  const salt = randomBytes(16);
  return `${salt.toString("hex")}:${scryptSync(password, salt, 64).toString("hex")}`;
}

export function verifyPassword(password: string, stored: string): boolean {
  const [saltHex, hashHex] = stored.split(":");
  const expected = Buffer.from(hashHex ?? "", "hex");
  const actual = scryptSync(password, Buffer.from(saltHex ?? "", "hex"), 64);
  return expected.length === actual.length && timingSafeEqual(expected, actual);
}

export async function startSession(userId: number) {
  const token = randomBytes(32).toString("hex");
  const expires = Date.now() + SESSION_DAYS * 24 * 60 * 60 * 1000;
  await db.prepare("INSERT INTO sessions (token_hash, user_id, expires_at) VALUES (?, ?, ?)").run(sha256(token), userId, expires);
  (await cookies()).set(COOKIE, token, {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    expires: new Date(expires),
    path: "/",
  });
}

export async function endSession() {
  const jar = await cookies();
  const token = jar.get(COOKIE)?.value;
  if (token) await db.prepare("DELETE FROM sessions WHERE token_hash = ?").run(sha256(token));
  jar.delete(COOKIE);
}

export async function getUser(): Promise<User | null> {
  const token = (await cookies()).get(COOKIE)?.value;
  if (!token) return null;
  const row = await db
    .prepare(
      `SELECT u.id, u.email, u.plan, u.plan_until, u.email_verified, u.reminder_emails
       FROM sessions s JOIN users u ON u.id = s.user_id
       WHERE s.token_hash = ? AND s.expires_at > ?`
    )
    .get(sha256(token), Date.now());
  if (!row) return null;
  const user = { ...(row as User) };
  // A paid plan ends at plan_until (payments don't renew by themselves). No date = no end.
  if (user.plan !== "free" && user.plan_until && user.plan_until <= Date.now()) user.plan = "free";
  if (!confirmationRequired()) user.email_verified = 1;
  return user;
}

export function validCredentials(email: unknown, password: unknown): { email: string; password: string } | null {
  const e = String(email ?? "").trim().toLowerCase();
  const p = String(password ?? "");
  if (e.length > 254 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(e)) return null;
  if (p.length < 8 || p.length > 200) return null;
  return { email: e, password: p };
}
