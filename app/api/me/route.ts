import { NextResponse } from "next/server";
import { getUser } from "@/lib/auth";
import { pruneJobs } from "@/lib/jobs";
import { signupsClosed } from "@/lib/launch";
import { sampleUsageFor, usageFor } from "@/lib/usage";

export async function GET() {
  // Called often, so old results never linger on a quiet site (at most once a minute, see pruneJobs).
  const [user] = await Promise.all([getUser(), pruneJobs()]);
  if (!user) return NextResponse.json({ user: null, signupsClosed: signupsClosed() });
  const [{ plan, left }, samples] = await Promise.all([usageFor(user), sampleUsageFor(user)]);
  return NextResponse.json({
    user: { email: user.email, plan: plan.name, planId: plan.id },
    left,
    sampleLeft: samples.left,
    sampleLimit: plan.sampleTries,
    needsVerification: !user.email_verified,
  });
}
