"use client";

import { useState } from "react";
import { plans } from "@/lib/plans";

export default function Pricing() {
  const [busy, setBusy] = useState("");
  const [error, setError] = useState("");

  async function choose(plan: string) {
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
      <h2 className="section-title">Pricing</h2>
      <div className="plans">
        {plans.map((p) => (
          <div className="card plan" key={p.id}>
            <h3>{p.name}</h3>
            <p className="price">
              {p.price}
              <span>{p.per}</span>
            </p>
            <p>{p.searches}</p>
            <p className="note">{p.sampleTries} free samples a month</p>
            {p.productEnv ? (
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
        A search checks up to about 50 recent public LinkedIn posts and shows your 10 best leads. A sample shows 1 lead. Scores are
        an AI's judgement and can be wrong: <a href="/how-scoring-works">see how scoring works</a>.
      </p>
      {error && <p className="error">{error}</p>}
    </section>
  );
}
