import crypto from "node:crypto";
import { plans } from "./plans";

// Server only. Razorpay subscriptions. Test keys (rzp_test_...) are Razorpay's sandbox: no real
// money moves. Live keys (rzp_live_...) use the same code. Keys come from the environment only.
export function razorpayKeys() {
  const keyId = process.env.RAZORPAY_KEY_ID;
  const secret = process.env.RAZORPAY_KEY_SECRET;
  return keyId && secret ? { keyId, secret } : null;
}

// Calls the Razorpay API. Never throws for an HTTP error: check `ok`.
export async function razorpay(path: string, init: { method?: string; body?: unknown } = {}) {
  const keys = razorpayKeys();
  if (!keys) return { ok: false, status: 503, data: null as any };
  const res = await fetch(`https://api.razorpay.com/v1${path}`, {
    method: init.method ?? "GET",
    headers: {
      Authorization: "Basic " + Buffer.from(`${keys.keyId}:${keys.secret}`).toString("base64"),
      "Content-Type": "application/json",
    },
    body: init.body === undefined ? undefined : JSON.stringify(init.body),
    signal: AbortSignal.timeout(20_000),
  });
  const data = await res.json().catch(() => null);
  return { ok: res.ok, status: res.status, data: data as any };
}

// Razorpay signs each webhook: hex HMAC-SHA256 of the raw body with the webhook secret.
export function validWebhookSignature(raw: string, signature: string, secret: string) {
  const expected = Buffer.from(crypto.createHmac("sha256", secret).update(raw).digest("hex"));
  const given = Buffer.from(signature);
  return expected.length === given.length && crypto.timingSafeEqual(expected, given);
}

// Maps a Razorpay plan id (from env) back to one of our plans.
export function planByRazorpayPlanId(planId: string) {
  return plans.find((p) => p.planEnv && process.env[p.planEnv] && process.env[p.planEnv] === planId);
}
