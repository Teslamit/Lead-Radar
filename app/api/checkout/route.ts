import { NextResponse } from "next/server";
import { getUser } from "@/lib/auth";
import { db } from "@/lib/db";
import { isPaid, plans } from "@/lib/plans";
import { razorpay, razorpayKeys } from "@/lib/razorpay";

// Step 1 of paying: creates a Razorpay order for the plan's price and remembers whose it is. The page
// then opens Razorpay's own payment window with it (card and UPI details never reach us). Nothing is
// unlocked here: /api/checkout/verify does that once Razorpay's signature checks out.
export async function POST(req: Request) {
  const user = await getUser();
  if (!user) return NextResponse.json({ error: "Sign in to choose a plan." }, { status: 401 });

  const body = await req.json().catch(() => null);
  const plan = plans.find((p) => p.id === body?.plan && isPaid(p.id));
  if (!plan) return NextResponse.json({ error: "Unknown plan." }, { status: 400 });

  const keys = razorpayKeys();
  if (!keys) return NextResponse.json({ error: "Payments aren't set up yet. Please check back soon." }, { status: 503 });

  const res = await razorpay("/orders", {
    method: "POST",
    body: { amount: plan.amount, currency: "INR", receipt: `lr_${user.id}_${Date.now()}`, notes: { user_id: String(user.id), plan: plan.id } },
  }).catch(() => null);
  if (!res?.ok || !res.data?.id) {
    console.error("Razorpay order failed", res?.status, res?.data?.error?.description);
    return NextResponse.json({ error: "Couldn't start checkout. Please try again." }, { status: 502 });
  }
  await db
    .prepare("INSERT INTO payments (order_id, user_id, plan, amount, created_at) VALUES (?, ?, ?, ?, ?)")
    .run(res.data.id, user.id, plan.id, plan.amount, Date.now());

  // The key id is public by design (Razorpay's payment window needs it); the secret never leaves the server.
  return NextResponse.json({ keyId: keys.keyId, orderId: res.data.id, amount: plan.amount, currency: "INR", planName: plan.name, email: user.email });
}
