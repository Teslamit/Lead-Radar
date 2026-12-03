"use client";

import { useEffect, useState } from "react";
import { plans } from "@/lib/plans";
import ManageBilling from "./ManageBilling";

// On the landing page (not signed in) paid plans link to sign-up; on the dashboard they open checkout.
// hasBilling: the account has paid before, so Dodo's billing page (cancel, change card, invoices) can be opened.
export default function Pricing({ signedIn = false, currentPlan, hasBilling = false }: { signedIn?: boolean; currentPlan?: string; hasBilling?: boolean }) {
  const [busy, setBusy] = useState("");
  const [error, setError] = useState("");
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
      window.location.href = data.url;
    } catch (err) {
      setError(err instanceof Error ? err.message : "Something went wrong.");
      setBusy("");
    }
  }

  return (
    <section id="pricing">
      <h2 className="section-title">{signedIn ? "Plans" : "Simple pricing"}</h2>
      <p className="note">{signedIn
          ? hasBilling
            ? "To cancel, change your card or get invoices, use Manage billing. Payments are handled by Dodo Payments."
            : "Change or upgrade any time. Payments are handled by Dodo Payments."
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
            {currentPlan === p.id && p.productEnv && hasBilling ? (
              <div className="current-paid">
                <p className="note current-plan">✓ Your current plan</p>
                <ManageBilling />
              </div>
            ) : currentPlan === p.id ? (
              <p className="note current-plan">✓ Your current plan</p>
            ) : p.productEnv && !signedIn ? (
              <a className="button" href={`/signup?plan=${p.id}`}>
                Choose {p.name}
              </a>
            ) : p.productEnv ? (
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
      {error && <p className="error">{error}</p>}
    </section>
  );
}
