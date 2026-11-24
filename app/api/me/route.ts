import { NextResponse } from "next/server";
import { getUser } from "@/lib/auth";
import { pruneJobs } from "@/lib/jobs";
import { signupsClosed } from "@/lib/launch";
import { sampleUsageFor, usageFor } from "@/lib/usage";
import { requireVerification } from "@/lib/verification";

export async function GET() {
  pruneJobs(); // this is called often, so old results never linger on a quiet site
  const user = await getUser();
  if (!user) return NextResponse.json({ user: null, signupsClosed: signupsClosed() });
  const { plan, left } = usageFor(user);
  return NextResponse.json({
    user: { email: user.email, plan: plan.name, planId: plan.id },
    left,
    sampleLeft: sampleUsageFor(user).left,
    sampleLimit: plan.sampleTries,
    needsVerification: requireVerification() && !user.email_verified,
  });
}
