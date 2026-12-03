import { NextResponse } from "next/server";
import { getUser } from "@/lib/auth";
import { plans } from "@/lib/plans";

// Creates a Dodo Payments checkout session for the signed-in user and returns
// its URL. Test mode unless DODO_PAYMENTS_ENVIRONMENT=live_mode. Access is
// granted by the verified webhook, never by the return URL.
export async function POST(req: Request) {
  const user = await getUser();
  if (!user) return NextResponse.json({ error: "Sign in to choose a plan." }, { status: 401 });

  const body = await req.json().catch(() => null);
  const plan = plans.find((p) => p.id === body?.plan);
  if (!plan || !plan.productEnv) {
    return NextResponse.json({ error: "Unknown plan." }, { status: 400 });
  }

  const apiKey = process.env.DODO_PAYMENTS_API_KEY;
  const productId = process.env[plan.productEnv];
  if (!apiKey || !productId) {
    return NextResponse.json({ error: "Payments aren't set up yet. Please check back soon." }, { status: 503 });
  }

  // Our own address, never one taken from the request (APP_URL; the request's own origin only in development).
  const base = process.env.APP_URL || (process.env.NODE_ENV !== "production" ? new URL(req.url).origin : "");
  if (!base) {
    console.error("APP_URL is not set; cannot build the checkout return address.");
    return NextResponse.json({ error: "Payments aren't set up yet. Please check back soon." }, { status: 503 });
  }

  const host = process.env.DODO_PAYMENTS_ENVIRONMENT === "live_mode" ? "live" : "test";
  const res = await fetch(`https://${host}.dodopayments.com/checkouts`, {
    method: "POST",
    headers: { "Content-Type": "application/json", Authorization: `Bearer ${apiKey}` },
    body: JSON.stringify({
      product_cart: [{ product_id: productId, quantity: 1 }],
      customer: { email: user.email },
      metadata: { user_id: String(user.id) },
      return_url: `${base}/dashboard?checkout=done`,
      cancel_url: `${base}/dashboard#pricing`, // shows a back button on Dodo's checkout page
    }),
    signal: AbortSignal.timeout(30_000),
  });
  const data = await res.json().catch(() => null);
  if (!res.ok || !data?.checkout_url) {
    console.error("Dodo checkout failed", res.status);
    return NextResponse.json({ error: "Couldn't start checkout. Please try again." }, { status: 502 });
  }
  return NextResponse.json({ url: data.checkout_url });
}
