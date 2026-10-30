import { NextResponse } from "next/server";
import { hashPassword, startSession, validCredentials, verifyPassword } from "@/lib/auth";
import { db } from "@/lib/db";
import { clearFailures, clientIp, lockedFor, recordFailure } from "@/lib/loginLimit";

// Checked against when the email has no account, so a wrong email takes as long as a wrong password.
const DUMMY_HASH = hashPassword("not-a-real-password");

export async function POST(req: Request) {
  const body = await req.json().catch(() => null);
  const creds = validCredentials(body?.email, body?.password);
  const email = creds?.email ?? String(body?.email ?? "").trim().toLowerCase().slice(0, 254);
  const ip = clientIp(req);

  const wait = lockedFor(email, ip);
  if (wait > 0) {
    const minutes = Math.ceil(wait / 60000);
    return NextResponse.json(
      { error: `Too many failed attempts. Try again in ${minutes} ${minutes === 1 ? "minute" : "minutes"}, or reset your password.` },
      { status: 429, headers: { "Retry-After": String(Math.ceil(wait / 1000)) } }
    );
  }

  const user = creds
    ? (db.prepare("SELECT id, password_hash FROM users WHERE email = ?").get(creds.email) as
        | { id: number; password_hash: string }
        | undefined)
    : undefined;
  const ok = creds ? verifyPassword(creds.password, user?.password_hash ?? DUMMY_HASH) && !!user : false;

  if (!creds || !user || !ok) {
    recordFailure(email, ip);
    return NextResponse.json({ error: "Wrong email or password." }, { status: 401 });
  }
  clearFailures(email, ip);
  await startSession(user.id);
  return NextResponse.json({ ok: true });
}
