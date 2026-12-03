import { NextResponse } from "next/server";
import { getUser } from "@/lib/auth";
import { db } from "@/lib/db";

// "Manage billing": opens Dodo's hosted customer portal, where the person can cancel or change
// their subscription, update their card and download invoices. Only for accounts that have paid
// (Dodo knows them as a customer). The link is made fresh each time and expires.
export async function POST() {
  const user = await getUser();
  if (!user) return NextResponse.json({ error: "Sign in first." }, { status: 401 });

  const apiKey = process.env.DODO_PAYMENTS_API_KEY;
  const base = process.env.APP_URL || (process.env.NODE_ENV !== "production" ? "http://localhost:3000" : "");
  if (!apiKey || !base) return NextResponse.json({ error: "Billing isn't set up yet. Please check back soon." }, { status: 503 });
  const host = process.env.DODO_PAYMENTS_ENVIRONMENT === "live_mode" ? "live" : "test";
  const dodo = (path: string, init?: RequestInit) =>
    fetch(`https://${host}.dodopayments.com${path}`, {
      ...init,
      headers: { Authorization: `Bearer ${apiKey}`, "Content-Type": "application/json" },
      signal: AbortSignal.timeout(15_000),
    });

  // The webhook stores the customer id. For accounts that paid before that, find it from the subscription.
  let customerId = user.dodo_customer_id;
  if (!customerId && user.dodo_subscription_id) {
    const res = await dodo(`/subscriptions/${encodeURIComponent(user.dodo_subscription_id)}`).catch(() => null);
    const sub = res?.ok ? await res.json().catch(() => null) : null;
    customerId = sub?.customer?.customer_id ?? null;
    if (customerId) await db.prepare("UPDATE users SET dodo_customer_id = ? WHERE id = ?").run(customerId, user.id);
  }
  if (!customerId) {
    return NextResponse.json({ error: "There's no billing account yet. It appears after your first payment." }, { status: 404 });
  }

  const returnUrl = encodeURIComponent(`${base}/dashboard#pricing`);
  const res = await dodo(`/customers/${encodeURIComponent(customerId)}/customer-portal/session?return_url=${returnUrl}`, { method: "POST" }).catch(() => null);
  const data = res?.ok ? await res.json().catch(() => null) : null;
  if (!data?.link) {
    console.error("Dodo customer portal failed", res?.status);
    return NextResponse.json({ error: "Couldn't open billing. Please try again." }, { status: 502 });
  }
  return NextResponse.json({ url: data.link });
}
