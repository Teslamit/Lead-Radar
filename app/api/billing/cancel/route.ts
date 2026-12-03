import { NextResponse } from "next/server";
import { getUser } from "@/lib/auth";
import { isPaid } from "@/lib/plans";
import { razorpay, razorpayKeys } from "@/lib/razorpay";

// "Cancel plan". An active subscription stops at the end of the period already paid for; one that
// hasn't started charging stops now. The plan goes back to Free when Razorpay's webhook says it ended.
export async function POST() {
  const user = await getUser();
  if (!user) return NextResponse.json({ error: "Sign in first." }, { status: 401 });
  if (!isPaid(user.plan) || !user.razorpay_subscription_id) {
    return NextResponse.json({ error: "There's no paid plan to cancel." }, { status: 404 });
  }
  if (!razorpayKeys()) return NextResponse.json({ error: "Billing isn't set up yet. Please check back soon." }, { status: 503 });

  const path = `/subscriptions/${encodeURIComponent(user.razorpay_subscription_id)}`;
  const sub = await razorpay(path).catch(() => null);
  const atEnd = sub?.data?.status === "active";
  const res = await razorpay(`${path}/cancel`, { method: "POST", body: { cancel_at_cycle_end: atEnd ? 1 : 0 } }).catch(() => null);
  if (!res?.ok) {
    console.error("Razorpay cancel failed", res?.status, res?.data?.error?.description);
    return NextResponse.json({ error: "Couldn't cancel right now. Please try again, or contact us." }, { status: 502 });
  }
  return NextResponse.json({
    message: atEnd
      ? "Cancelled. You keep your plan until the end of the period you paid for, and you won't be charged again."
      : "Cancelled. You won't be charged.",
  });
}
