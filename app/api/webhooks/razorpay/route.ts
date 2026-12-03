import crypto from "node:crypto";
import { NextResponse } from "next/server";
import { db, type User } from "@/lib/db";
import { planByRazorpayPlanId, validWebhookSignature } from "@/lib/razorpay";

// Razorpay webhook. The signature is checked on the raw body before anything else;
// a paid plan is only ever granted from here, never from the checkout window.
// "pending" (a renewal payment is being retried) keeps the plan for now.
const GRANT = ["subscription.activated", "subscription.charged", "subscription.resumed", "subscription.updated"];
const REVOKE = ["subscription.cancelled", "subscription.completed", "subscription.halted", "subscription.paused"];

export async function POST(req: Request) {
  const secret = process.env.RAZORPAY_WEBHOOK_SECRET;
  if (!secret) return NextResponse.json({ error: "Webhook not configured." }, { status: 503 });

  const raw = await req.text();
  if (!validWebhookSignature(raw, req.headers.get("x-razorpay-signature") ?? "", secret)) {
    return NextResponse.json({ error: "Invalid signature" }, { status: 401 });
  }
  let event: any;
  try {
    event = JSON.parse(raw);
  } catch {
    return NextResponse.json({ error: "Bad body" }, { status: 400 });
  }

  const type = String(event?.event ?? "");
  if (![...GRANT, ...REVOKE].includes(type)) return NextResponse.json({ received: true });

  const sub = event.payload?.subscription?.entity ?? {};
  const subscriptionId = String(sub.id ?? "");
  const userId = Number(sub.notes?.user_id);
  // Razorpay sends the same event id again on a retry; the body's hash is a fallback.
  const eventId = req.headers.get("x-razorpay-event-id") || crypto.createHash("sha256").update(raw).digest("hex");
  const created = Number(event.created_at);
  const sentAt = Number.isFinite(created) && created > 0 ? new Date(created * 1000).toISOString() : new Date().toISOString();

  // The idempotency claim and the plan change commit together, so a failure
  // rolls both back and Razorpay's retry can try again.
  try {
    await db.transaction(async (tx) => {
      const claim = await tx.prepare("INSERT OR IGNORE INTO webhook_events (id, type) VALUES (?, ?)").run(eventId, type);
      if (claim.changes !== 1 || !Number.isInteger(userId)) return;
      const user = (await tx.prepare("SELECT * FROM users WHERE id = ?").get(userId)) as User | undefined;

      // Events can arrive out of order: ignore anything older than the last applied one.
      // (Same second is allowed: Razorpay often sends activated and charged together.)
      if (!user || sentAt < user.plan_event_at) return;
      if (GRANT.includes(type)) {
        const plan = planByRazorpayPlanId(String(sub.plan_id ?? ""));
        if (!plan) return console.error("Razorpay webhook: unknown plan", sub.plan_id);
        await tx
          .prepare("UPDATE users SET plan = ?, razorpay_subscription_id = ?, plan_event_at = ? WHERE id = ?")
          .run(plan.id, subscriptionId, sentAt, user.id);
      } else if (!user.razorpay_subscription_id || user.razorpay_subscription_id === subscriptionId) {
        await tx.prepare("UPDATE users SET plan = 'free', plan_event_at = ? WHERE id = ?").run(sentAt, user.id);
      }
    });
  } catch (err) {
    console.error("Razorpay webhook failed", err);
    return NextResponse.json({ error: "Processing failed" }, { status: 500 });
  }
  return NextResponse.json({ received: true });
}
