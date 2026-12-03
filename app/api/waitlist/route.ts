import { NextResponse } from "next/server";
import { db } from "@/lib/db";
import { clientIp } from "@/lib/loginLimit";

// Joins the waitlist. The answer is the same whether or not the email was already there, so
// this can't be used to find out who is on the list. Limited per address, like sign-ups.
const PER_DAY = 5;
const DAY = 24 * 60 * 60 * 1000;

export async function POST(req: Request) {
  const body = await req.json().catch(() => null);
  const email = String(body?.email ?? "").trim().toLowerCase();
  if (email.length > 254 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    return NextResponse.json({ error: "Enter a valid email address." }, { status: 400 });
  }

  const ip = clientIp(req);
  await db.prepare("DELETE FROM signup_attempts WHERE at <= ?").run(Date.now() - DAY);
  const recent = (await db.prepare("SELECT COUNT(*) AS c FROM signup_attempts WHERE ip = ? AND at > ?").get(ip, Date.now() - DAY) as { c: number }).c;
  if (ip !== "unknown" && recent >= PER_DAY) {
    return NextResponse.json({ error: "Too many requests from this place today. Please try again tomorrow." }, { status: 429 });
  }
  await db.prepare("INSERT INTO signup_attempts (ip, at) VALUES (?, ?)").run(ip, Date.now());
  await db.prepare("INSERT OR IGNORE INTO waitlist (email, created_at) VALUES (?, ?)").run(email, Date.now());
  return NextResponse.json({ ok: true, message: "You're on the list. We'll email you when Lead Radar opens." });
}
