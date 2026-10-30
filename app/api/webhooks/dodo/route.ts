import { NextResponse } from "next/server";
import { Webhook } from "standardwebhooks";
import { db, type User } from "@/lib/db";
import { planByProductId } from "@/lib/planProducts";

// Dodo Payments webhook. The signature is checked on the raw body before
// anything else; a paid plan is only ever granted from here.
const GRANT = ["subscription.active", "subscription.renewed", "subscription.unpaused", "subscription.plan_changed"];
const REVOKE = ["subscription.cancelled", "subscription.expired", "subscription.on_hold", "subscription.paused", "subscription.failed"];

export async function POST(req: Request) {
  const key = process.env.DODO_PAYMENTS_WEBHOOK_KEY;
  if (!key) return NextResponse.json({ error: "Webhook not configured." }, { status: 503 });

  const raw = await req.text();
  const webhookId = req.headers.get("webhook-id") ?? "";
  let event: any;
  try {
    event = new Webhook(key).verify(raw, {
      "webhook-id": webhookId,
      "webhook-signature": req.headers.get("webhook-signature") ?? "",
      "webhook-timestamp": req.headers.get("webhook-timestamp") ?? "",
    });
  } catch {
    return NextResponse.json({ error: "Invalid signature" }, { status: 401 });
  }

  const type = String(event?.type ?? "");
  if (![...GRANT, ...REVOKE].includes(type)) return NextResponse.json({ received: true });

  const data = event.data ?? {};
  const userId = Number(data.metadata?.user_id);
  const email = String(data.customer?.email ?? "").toLowerCase();
  const sentAt = String(event.timestamp ?? "");

  // The idempotency claim and the plan change commit together, so a failure
  // rolls both back and Dodo's retry can try again.
  db.exec("BEGIN IMMEDIATE");
  try {
    const claim = db.prepare("INSERT OR IGNORE INTO webhook_events (id, type) VALUES (?, ?)").run(webhookId, type);
    if (claim.changes === 1) {
      const user = (Number.isInteger(userId)
        ? db.prepare("SELECT * FROM users WHERE id = ?").get(userId)
        : email
          ? db.prepare("SELECT * FROM users WHERE email = ?").get(email)
          : undefined) as User | undefined;

      // Events can arrive out of order: ignore anything older than the last applied one.
      if (user && sentAt > user.plan_event_at) {
        if (GRANT.includes(type)) {
          const plan = planByProductId(String(data.product_id ?? ""));
          if (plan) {
            db.prepare("UPDATE users SET plan = ?, dodo_subscription_id = ?, plan_event_at = ? WHERE id = ?").run(
              plan.id,
              String(data.subscription_id ?? ""),
              sentAt,
              user.id
            );
          } else {
            console.error("Dodo webhook: unknown product", data.product_id);
          }
        } else if (!user.dodo_subscription_id || user.dodo_subscription_id === data.subscription_id) {
          db.prepare("UPDATE users SET plan = 'free', plan_event_at = ? WHERE id = ?").run(sentAt, user.id);
        }
      }
    }
    db.exec("COMMIT");
  } catch (err) {
    db.exec("ROLLBACK");
    console.error("Dodo webhook failed", err);
    return NextResponse.json({ error: "Processing failed" }, { status: 500 });
  }
  return NextResponse.json({ received: true });
}
