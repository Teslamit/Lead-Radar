import { NextResponse } from "next/server";
import { getUser } from "@/lib/auth";
import { db } from "@/lib/db";
import { PAID_DAYS } from "@/lib/plans";
import { validPaymentSignature } from "@/lib/razorpay";

// Step 2 of paying: Razorpay's payment window hands the page the payment id and a signature, and
// the page sends them here. The plan is unlocked only if the signature is Razorpay's (checked with
// the key secret) and the order is one this account started. Each payment counts once and adds
// PAID_DAYS; paying again for the same plan before it ends adds to the time left.
export async function POST(req: Request) {
  const user = await getUser();
  if (!user) return NextResponse.json({ error: "Sign in first." }, { status: 401 });
  const secret = process.env.RAZORPAY_KEY_SECRET;
  if (!secret) return NextResponse.json({ error: "Payments aren't set up yet. Please check back soon." }, { status: 503 });

  const body = await req.json().catch(() => null);
  const orderId = String(body?.orderId ?? "");
  const paymentId = String(body?.paymentId ?? "");
  const signature = String(body?.signature ?? "");
  if (!orderId || !paymentId || !validPaymentSignature(orderId, paymentId, signature, secret)) {
    return NextResponse.json({ error: "We couldn't confirm that payment. If money left your account, contact us with the payment id." }, { status: 400 });
  }

  const order = (await db.prepare("SELECT plan FROM payments WHERE order_id = ? AND user_id = ?").get(orderId, user.id)) as { plan: string } | undefined;
  if (!order) return NextResponse.json({ error: "That payment doesn't belong to this account." }, { status: 404 });

  const now = Date.now();
  const until = await db.transaction(async (tx) => {
    const claim = await tx.prepare("UPDATE payments SET payment_id = ?, paid_at = ? WHERE order_id = ? AND paid_at IS NULL").run(paymentId, now, orderId);
    const row = (await tx.prepare("SELECT plan, plan_until FROM users WHERE id = ?").get(user.id)) as { plan: string; plan_until: number | null };
    if (claim.changes !== 1) return row.plan_until; // already counted: a page retry or a repeat
    const from = row.plan === order.plan && row.plan_until && row.plan_until > now ? row.plan_until : now;
    const end = from + PAID_DAYS * 24 * 60 * 60 * 1000;
    await tx.prepare("UPDATE users SET plan = ?, plan_until = ? WHERE id = ?").run(order.plan, end, user.id);
    return end;
  });
  return NextResponse.json({ ok: true, plan: order.plan, until });
}
