import { createHash } from "node:crypto";
import { NextResponse } from "next/server";
import { hashPassword } from "@/lib/auth";
import { db } from "@/lib/db";

const sha256 = (s: string) => createHash("sha256").update(s).digest("hex");

export async function POST(req: Request) {
  const body = await req.json().catch(() => null);
  const token = String(body?.token ?? "");
  const password = String(body?.password ?? "");
  if (password.length < 8 || password.length > 200) {
    return NextResponse.json({ error: "Choose a password of at least 8 characters." }, { status: 400 });
  }

  const row = await db
    .prepare("SELECT user_id FROM password_resets WHERE token_hash = ? AND expires_at > ?")
    .get(sha256(token), Date.now()) as { user_id: number } | undefined;
  if (!row) {
    return NextResponse.json({ error: "This reset link has expired or was already used. Ask for a new one." }, { status: 400 });
  }

  // Change the password, use up the link, and sign the account out everywhere.
  try {
    await db.transaction(async (tx) => {
      await tx.prepare("UPDATE users SET password_hash = ? WHERE id = ?").run(hashPassword(password), row.user_id);
      await tx.prepare("DELETE FROM password_resets WHERE user_id = ?").run(row.user_id);
      await tx.prepare("DELETE FROM sessions WHERE user_id = ?").run(row.user_id);
      // The reset link came by email, so the address is proven.
      await tx.prepare("UPDATE users SET email_verified = 1 WHERE id = ?").run(row.user_id);
    });
  } catch (err) {
    console.error(err);
    return NextResponse.json({ error: "Something went wrong. Please try again." }, { status: 500 });
  }
  return NextResponse.json({ ok: true });
}
