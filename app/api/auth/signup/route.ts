import { NextResponse } from "next/server";
import { hashPassword, startSession, validCredentials } from "@/lib/auth";
import { db } from "@/lib/db";
import { signupsClosed } from "@/lib/launch";
import { clientIp } from "@/lib/loginLimit";
import { requireVerification, sendVerification, siteBase } from "@/lib/verification";

// Each free account gets real searches that cost money, so sign-ups are limited per address.
const SIGNUPS_PER_DAY = 5;
const DAY = 24 * 60 * 60 * 1000;

export async function POST(req: Request) {
  if (signupsClosed()) {
    return NextResponse.json({ error: "Sign-ups are not open yet. Join the waitlist and we will tell you when they open.", waitlist: true }, { status: 403 });
  }
  const body = await req.json().catch(() => null);
  const creds = validCredentials(body?.email, body?.password);
  if (!creds) {
    return NextResponse.json({ error: "Enter a valid email and a password of at least 8 characters." }, { status: 400 });
  }

  const ip = clientIp(req);
  db.prepare("DELETE FROM signup_attempts WHERE at <= ?").run(Date.now() - DAY);
  const recent = (db.prepare("SELECT COUNT(*) AS c FROM signup_attempts WHERE ip = ? AND at > ?").get(ip, Date.now() - DAY) as { c: number }).c;
  // Locally (and behind a proxy that hides it) the address is unknown: don't lump everyone together.
  if (ip !== "unknown" && recent >= SIGNUPS_PER_DAY) {
    return NextResponse.json({ error: "Too many accounts were created from this place today. Please try again tomorrow." }, { status: 429 });
  }

  if (db.prepare("SELECT 1 FROM users WHERE email = ?").get(creds.email)) {
    return NextResponse.json({ error: "That email already has an account. Try signing in." }, { status: 409 });
  }
  const r = db
    .prepare("INSERT INTO users (email, password_hash) VALUES (?, ?)")
    .run(creds.email, hashPassword(creds.password));
  db.prepare("INSERT INTO signup_attempts (ip, at) VALUES (?, ?)").run(ip, Date.now());
  const userId = Number(r.lastInsertRowid);
  if (requireVerification()) await sendVerification({ id: userId, email: creds.email }, siteBase(req));
  await startSession(userId);
  return NextResponse.json({ ok: true });
}
