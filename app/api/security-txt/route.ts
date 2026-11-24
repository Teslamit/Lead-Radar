import { NextResponse } from "next/server";

// Served at /.well-known/security.txt (see the rewrite in next.config.mjs): the standard place
// security researchers look for where to report a problem. Needs CONTACT_EMAIL.
export async function GET(req: Request) {
  const email = process.env.CONTACT_EMAIL;
  if (!email) return new NextResponse("Not found", { status: 404 });
  const base = process.env.APP_URL || new URL(req.url).origin;
  const expires = new Date(Date.now() + 365 * 24 * 60 * 60 * 1000).toISOString();
  const body = [`Contact: mailto:${email}`, `Expires: ${expires}`, "Preferred-Languages: en", `Canonical: ${base}/.well-known/security.txt`, ""].join("\n");
  return new NextResponse(body, { headers: { "Content-Type": "text/plain; charset=utf-8" } });
}
