"use client";

import { useEffect, useState } from "react";
import { isPaid, PAID_DAYS, plans } from "@/lib/plans";

// Razorpay's payment window script, loaded only when someone chooses a plan.
function loadRazorpay(): Promise<any> {
  const w = window as any;
  if (w.Razorpay) return Promise.resolve(w.Razorpay);
  return new Promise((resolve, reject) => {
    const script = document.createElement("script");
    script.src = "https://checkout.razorpay.com/v1/checkout.js";
    script.onload = () => resolve(w.Razorpay);
    script.onerror = () => reject(new Error("Couldn't open the payment window. Check your connection and try again."));
    document.body.appendChild(script);
  });
}

// On the landing page (not signed in) paid plans link to sign-up; on the dashboard they open checkout.
// paidUntil: the date the current paid plan ends, already written out by the server.
export default function Pricing({ signedIn = false, currentPlan, paidUntil = "" }: { signedIn?: boolean; currentPlan?: string; paidUntil?: string }) {
  const [busy, setBusy] = useState("");
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  // A plan picked on the landing page before signing up ("Choose Starter") is remembered, so the
  // dashboard can point straight at it.
  const [picked, setPicked] = useState("");

  useEffect(() => {
    if (!signedIn) return;
    try {
      const plan = localStorage.getItem("lr_plan_intent") ?? "";
      if (plan && plan !== currentPlan) setPicked(plan);
    } catch {}
  }, [signedIn, currentPlan]);

  async function choose(plan: string) {
    try {
      localStorage.removeItem("lr_plan_intent");
    } catch {}
    setBusy(plan);
    setError("");
    try {
      const res = await fetch("/api/checkout", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ plan }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error ?? "Something went wrong.");
      const Razorpay = await loadRazorpay();
      const checkout = new Razorpay({
        key: data.keyId,
        order_id: data.orderId,
        amount: data.amount,
        currency: data.currency,
        name: "Lead Radar",
        description: `${data.planName} plan, ${PAID_DAYS} days`,
        prefill: { email: data.email },
        theme: { color: "#a855f7" },
        handler: (r: any) => confirmPayment(r),
        modal: { ondismiss: () => setBusy("") },
      });
      checkout.on("payment.failed", (r: any) => setError(r?.error?.description ?? "The payment didn't go through. Please try again."));
      checkout.open();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Something went wrong.");
      setBusy("");
    }
  }

  // Razorpay's window hands back the payment id and its signature; the server checks the signature
  // and only then unlocks the plan.
  async function confirmPayment(r: { razorpay_order_id: string; razorpay_payment_id: string; razorpay_signature: string }) {
    setNotice("Payment received. Unlocking your plan…");
    const res = await fetch("/api/checkout/verify", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ orderId: r.razorpay_order_id, paymentId: r.razorpay_payment_id, signature: r.razorpay_signature }),
    }).catch(() => null);
    const data = await res?.json().catch(() => null);
    if (res?.ok) {
      window.location.href = "/dashboard?checkout=done";
      return;
    }
    setBusy("");
    setNotice("");
    setError(`${data?.error ?? "We couldn't confirm your payment."} Payment id: ${r.razorpay_payment_id}`);
  }

  return (
    <section id="pricing">
      <h2 className="section-title">{signedIn ? "Plans" : "Simple pricing"}</h2>
      <p className="note">{signedIn
          ? `Each payment unlocks the plan for ${PAID_DAYS} days and doesn't renew by itself, so there's nothing to cancel. Payments are handled by Razorpay.`
          : "Start free with examples and samples. Upgrade for full searches."}</p>
      {picked && <p className="hint picked-note">You picked the {picked === "pro" ? "Pro" : "Starter"} plan before signing up. Press Choose below to finish.</p>}
      <div className="plans">
        {plans.map((p) => (
          <div className={`card plan${p.id === "starter" ? " featured" : ""}${picked === p.id ? " picked" : ""}`} key={p.id}>
            <h3>
              {p.name}
            </h3>
            <div className="price-row">
              <p className="price">
                {p.price}
                <span>{p.per}</span>
              </p>
              {p.id === "starter" && <span className="price-tag">✓ Recommended</span>}
            </div>
            <p>{p.searches}</p>
            <ul className="plan-features">
              {p.features.map((f) => (
                <li key={f}>{f}</li>
              ))}
            </ul>
            {currentPlan === p.id && isPaid(p.id) ? (
              <div className="current-paid">
                <p className="note current-plan">✓ Your current plan{paidUntil ? `, paid until ${paidUntil}` : ""}</p>
                <button type="button" className="secondary" disabled={busy !== ""} onClick={() => choose(p.id)}>
                  {busy === p.id ? "Opening..." : `Add ${PAID_DAYS} days`}
                </button>
              </div>
            ) : currentPlan === p.id ? (
              <p className="note current-plan">✓ Your current plan</p>
            ) : isPaid(p.id) && !signedIn ? (
              <a className="button" href={`/signup?plan=${p.id}`}>
                Choose {p.name}
              </a>
            ) : isPaid(p.id) ? (
              <button type="button" disabled={busy !== ""} onClick={() => choose(p.id)}>
                {busy === p.id ? "Opening..." : `Choose ${p.name}`}
              </button>
            ) : (
              <p className="note">Your starting plan</p>
            )}
          </div>
        ))}
      </div>
      <p className="note small-print">
        A search checks up to about 50 recent public LinkedIn posts (40, plus up to 24 Reddit posts, when you name Reddit communities) and shows your 10 best leads. A sample shows 1 lead. Scores are
        an AI's judgement and can be wrong: <a href="/how-scoring-works">see how scoring works</a>.
      </p>
      {notice && <p className="hint" role="status">{notice}</p>}
      {error && <p className="error">{error}</p>}
    </section>
  );
}
