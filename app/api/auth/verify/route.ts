import { NextResponse } from "next/server";
import { confirmToken, siteBase } from "@/lib/verification";

// The link in the confirmation email lands here, then sends the person back to the site.
export async function GET(req: Request) {
  const token = new URL(req.url).searchParams.get("token") ?? "";
  const ok = /^[0-9a-f]{64}$/.test(token) && confirmToken(token);
  const base = siteBase(req) || new URL(req.url).origin;
  return NextResponse.redirect(new URL(ok ? "/?verified=1" : "/?verified=0", base));
}
