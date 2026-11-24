"use client";

import { useState } from "react";

// Shown instead of the sign-up form while LAUNCH_MODE=waitlist.
export default function WaitlistForm({ onSignIn }: { onSignIn: () => void }) {
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");

  async function submit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const email = String(new FormData(e.currentTarget).get("email") ?? "");
    setBusy(true);
    setError("");
    try {
      const res = await fetch("/api/waitlist", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error ?? "Something went wrong.");
      setMessage(data.message);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Something went wrong.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <form onSubmit={submit}>
      <h2 className="section-title">Get early access</h2>
      <p className="note">Sign-ups are not open yet. Leave your email and we will tell you when they open.</p>
      {message ? (
        <p>{message}</p>
      ) : (
        <>
          <label>
            Email
            <input name="email" type="email" required autoComplete="email" />
          </label>
          <p className="note">
            We keep your email only to tell you when Lead Radar opens. See our <a href="/privacy">Privacy</a> page.
          </p>
          <button type="submit" disabled={busy}>
            {busy ? "Please wait..." : "Join the waitlist"}
          </button>{" "}
        </>
      )}
      <button type="button" className="secondary" onClick={onSignIn}>
        I already have an account
      </button>
      {error && <p className="error">{error}</p>}
    </form>
  );
}
