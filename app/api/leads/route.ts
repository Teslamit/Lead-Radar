import { NextResponse } from "next/server";
import { getUser } from "@/lib/auth";
import { isPaid, UPGRADE_ERROR } from "@/lib/plans";
import { MAX_SAVED } from "@/lib/savedLeads";
import { countSaved, parseNewLead, removeAll, save, savedUrls, summary } from "@/lib/savedLeadsStore";

// Saved leads: the signed-in person's own list (paid plans). Nothing is saved unless they press Save.
// A Free account keeps any leads it saved while on a paid plan; they show again after upgrading.
async function member() {
  const user = await getUser();
  if (!user) return { error: NextResponse.json({ error: "Sign in first." }, { status: 401 }) };
  if (!user.email_verified) {
    return { error: NextResponse.json({ error: "Please confirm your email address first.", needsVerification: true }, { status: 403 }) };
  }
  if (!isPaid(user.plan)) return { error: NextResponse.json({ error: UPGRADE_ERROR, upgrade: true }, { status: 402 }) };
  return { user };
}

// All saved leads with their lists and counts. ?urls=1 returns only the post links (so result cards can show "Saved").
export async function GET(req: Request) {
  const { user, error } = await member();
  if (!user) return error;
  if (new URL(req.url).searchParams.get("urls") === "1") return NextResponse.json({ urls: await savedUrls(user.id) });
  return NextResponse.json(await summary(user.id));
}

// Saves one lead: { lead: { url, profileUrl, name, headline, post, postedAt, score, reason, draft }, list? }
export async function POST(req: Request) {
  const { user, error } = await member();
  if (!user) return error;
  const body = await req.json().catch(() => null);
  const lead = parseNewLead(body?.lead);
  if (!lead) return NextResponse.json({ error: "That lead can't be saved." }, { status: 400 });
  if ((await countSaved(user.id)) >= MAX_SAVED) {
    return NextResponse.json(
      { error: `You have ${MAX_SAVED} saved leads, which is the most for now. Remove some in your Saved leads list to save more.`, limitReached: true },
      { status: 403 }
    );
  }
  return NextResponse.json({ saved: await save(user.id, lead, body?.list) });
}

// Deletes every saved lead of this account.
export async function DELETE() {
  const { user, error } = await member();
  if (!user) return error;
  return NextResponse.json({ deleted: await removeAll(user.id) });
}
