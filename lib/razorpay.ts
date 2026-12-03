import crypto from "node:crypto";

// Server only. Razorpay Standard Checkout with Orders: the server creates an order, Razorpay's own
// payment window takes the payment, and the server checks Razorpay's signature before unlocking
// anything. Test keys (rzp_test_...) are Razorpay's sandbox: no real money moves. Live keys
// (rzp_live_...) use the same code. Keys come from the environment only.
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

// After a payment, Razorpay hands the page razorpay_signature: hex HMAC-SHA256 of
// "order_id|payment_id" with the key secret. Only Razorpay (and we) know the secret, so a matching
// signature proves Razorpay took this payment for this order.
export function validPaymentSignature(orderId: string, paymentId: string, signature: string, secret: string) {
  const expected = Buffer.from(crypto.createHmac("sha256", secret).update(`${orderId}|${paymentId}`).digest("hex"));
  const given = Buffer.from(signature);
  return expected.length === given.length && crypto.timingSafeEqual(expected, given);
}
