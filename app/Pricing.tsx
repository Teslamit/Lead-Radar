"use client";

import { useEffect, useState } from "react";
import { plans } from "@/lib/plans";
import CancelPlan from "./CancelPlan";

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
// hasBilling: the account pays through a Razorpay subscription, so it can be cancelled here.
export default function Pricing({ signedIn = false, currentPlan, hasBilling = false }: { signedIn?: boolean; currentPlan?: string; hasBilling?: boolean }) {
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
      if (data.changed) return waitForPlan(plan);
      const Razorpay = await loadRazorpay();
      const checkout = new Razorpay({
        key: data.keyId,
        subscription_id: data.subscriptionId,
        name: "Lead Radar",
        description: `${data.planName} plan`,
        prefill: { email: data.email },
        theme: { color: "#a855f7" },
        handler: () => waitForPlan(plan),
        modal: { ondismiss: () => setBusy("") },
      });
      checkout.on("payment.failed", (r: any) => setError(r?.error?.description ?? "The payment didn't go through. Please try again."));
      checkout.open();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Something went wrong.");
      setBusy("");
    }
  }

  // The plan is switched on by Razorpay's webhook, not by the payment window: check a few times,
  // then reload the dashboard (it shows the paid features).
  async function waitForPlan(plan: string) {
    setBusy(plan);
    setNotice("Payment received. Unlocking your plan, this takes a few seconds…");
    for (let i = 0; i < 20; i++) {
      await new Promise((r) => setTimeout(r, 3000));
      const me = await fetch("/api/me").then((r) => r.json()).catch(() => null);
      if (me?.user?.planId === plan) {
        window.location.href = "/dashboard?checkout=done";
        return;
      }
    }
    setBusy("");
    setNotice("Your payment went through. Your plan should appear in a minute: refresh this page.");
  }

  return (
    <section id="pricing">
      <h2 className="section-title">{signedIn ? "Plans" : "Simple pricing"}</h2>
      <p className="note">{signedIn
          ? hasBilling
            ? "Switch plans any time, or cancel with Cancel plan. Payments are handled by Razorpay."
            : "Change or upgrade any time. Payments are handled by Razorpay."
          : "Start free with examples and samples. Upgrade for full searches."}</p>
      {picked && <p className="hint picked-note">You picked the {picked === "pro" ? "Pro" : "Starter"} plan before signing up. Press Choose below to finish.</p>}
      <div className="plans">
        {plans.map((p) => (
          <div className={`card plan${p.id === "starter" ? " featured" : ""}${picked === p.id ? " picked" : ""}`} key={p.id}>
            <h3>
              {p.name}
              {p.id === "starter" && <span className="plan-tag">Recommended</span>}
            </h3>
            <p className="price">
              {p.price}
              <span>{p.per}</span>
            </p>
            <p>{p.searches}</p>
            <ul className="plan-features">
              {p.features.map((f) => (
                <li key={f}>{f}</li>
              ))}
            </ul>
            {currentPlan === p.id && p.planEnv && hasBilling ? (
              <div className="current-paid">
                <p className="note current-plan">✓ Your current plan</p>
                <CancelPlan />
              </div>
            ) : currentPlan === p.id ? (
              <p className="note current-plan">✓ Your current plan</p>
            ) : p.planEnv && !signedIn ? (
              <a className="button" href={`/signup?plan=${p.id}`}>
                Choose {p.name}
              </a>
            ) : p.planEnv ? (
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
