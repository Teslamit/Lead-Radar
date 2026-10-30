import { NextResponse } from "next/server";
import { getUser } from "@/lib/auth";
import { sendVerification, siteBase } from "@/lib/verification";

export async function POST(req: Request) {
  const user = await getUser();
  if (!user) return NextResponse.json({ error: "Sign in first." }, { status: 401 });
  if (user.email_verified) return NextResponse.json({ ok: true, message: "Your email is already confirmed." });
  const sent = await sendVerification(user, siteBase(req));
  return NextResponse.json({ ok: true, message: sent ? "We sent a new link. Check your inbox." : "A link was sent a moment ago. Please check your inbox, or wait a minute." });
}
