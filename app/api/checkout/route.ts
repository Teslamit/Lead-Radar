import { NextResponse } from "next/server";
import { getUser } from "@/lib/auth";
import { isPaid, plans } from "@/lib/plans";
import { razorpay, razorpayKeys } from "@/lib/razorpay";

// Starts a Razorpay subscription for the signed-in user. The page then opens Razorpay's own
// payment window with it (the card details never reach us). Access is granted by the verified
// webhook, never by the payment window. Someone already paying is moved to the new plan instead
// of being given a second subscription.
export async function POST(req: Request) {
  const user = await getUser();
  if (!user) return NextResponse.json({ error: "Sign in to choose a plan." }, { status: 401 });

  const body = await req.json().catch(() => null);
  const plan = plans.find((p) => p.id === body?.plan);
  if (!plan || !plan.planEnv) {
    return NextResponse.json({ error: "Unknown plan." }, { status: 400 });
  }

  const keys = razorpayKeys();
  const planId = process.env[plan.planEnv];
  if (!keys || !planId) {
    return NextResponse.json({ error: "Payments aren't set up yet. Please check back soon." }, { status: 503 });
  }

  if (isPaid(user.plan) && user.razorpay_subscription_id) {
    const res = await razorpay(`/subscriptions/${encodeURIComponent(user.razorpay_subscription_id)}`, {
      method: "PATCH",
      body: { plan_id: planId, schedule_change_at: "now", customer_notify: 1 },
    }).catch(() => null);
    if (!res?.ok) {
      console.error("Razorpay plan change failed", res?.status, res?.data?.error?.description);
      return NextResponse.json({ error: "Couldn't change your plan here. Cancel your current plan first, then choose the new one." }, { status: 502 });
    }
    return NextResponse.json({ changed: true });
  }

  const res = await razorpay("/subscriptions", {
    method: "POST",
    // total_count is required: 120 monthly payments (10 years), ended earlier by cancelling.
    body: { plan_id: planId, total_count: 120, quantity: 1, customer_notify: 1, notes: { user_id: String(user.id) } },
  }).catch(() => null);
  if (!res?.ok || !res.data?.id) {
    console.error("Razorpay subscription failed", res?.status, res?.data?.error?.description);
    return NextResponse.json({ error: "Couldn't start checkout. Please try again." }, { status: 502 });
  }
  // The key id is public by design (Razorpay's payment window needs it); the secret never leaves the server.
  return NextResponse.json({ keyId: keys.keyId, subscriptionId: res.data.id, planName: plan.name, email: user.email });
}
