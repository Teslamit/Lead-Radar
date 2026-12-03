"use client";

import { useEffect, useState } from "react";
import WaitlistForm from "./WaitlistForm";

type Mode = "login" | "signup" | "forgot" | "reset" | "check-email";

const titles: Record<Mode, string> = {
  signup: "Create your free account",
  login: "Welcome back",
  forgot: "Reset your password",
  reset: "Choose a new password",
  "check-email": "Check your inbox",
};

const subtitles: Partial<Record<Mode, string>> = {
  signup: "Free: example leads and 2 free samples a month. No card needed.",
  login: "Sign in to find your next leads.",
  forgot: "Enter your email and we'll send you a link.",
};

// Sign-in and sign-up, used by /login and /signup. Sign-up goes straight to the dashboard.
// When email confirmation is switched on (lib/verification.ts), the server doesn't sign the new
// account in, and sign-up ends on a "check your inbox" step instead.
export default function AuthPanel({ initialMode, signupsClosed = false }: { initialMode: "login" | "signup"; signupsClosed?: boolean }) {
  const [mode, setMode] = useState<Mode>(initialMode);
  const [resetToken, setResetToken] = useState("");
  const [email, setEmail] = useState("");
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");
  const [unverified, setUnverified] = useState(false);
  const [busy, setBusy] = useState(false);

  // Links from emails: ?reset=<token> (password reset) and ?verified=1/0 (email confirm).
  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const token = params.get("reset");
    // "Choose Starter" on the landing page: remember the plan for the dashboard (see Pricing).
    const plan = params.get("plan");
    if (plan === "starter" || plan === "pro") {
      try {
        localStorage.setItem("lr_plan_intent", plan);
      } catch {}
    }
    // The email typed into the free sample, so it needn't be typed again.
    try {
      const known = localStorage.getItem("lr_email");
      if (known) setEmail(known);
    } catch {}
    const verified = params.get("verified");
    if (token) {
      setResetToken(token);
      setMode("reset");
    } else if (verified === "1") {
      setMessage("Email confirmed. Sign in to start finding leads.");
    } else if (verified === "0") {
      setError("That confirm link has expired. Enter your email and password, then press Resend email.");
    }
    if (token || verified || plan) window.history.replaceState(null, "", window.location.pathname);
  }, []);

  function go(next: Mode) {
    setMode(next);
    setError("");
    setMessage("");
    setUnverified(false);
  }

  async function resend() {
    setBusy(true);
    const d = await fetch("/api/auth/resend-verification", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ email }),
    })
      .then((r) => r.json())
      .catch(() => null);
    setBusy(false);
    setError("");
    setMessage(d?.message ?? "Couldn't send the email. Please try again.");
  }

  async function submit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const values: Record<string, unknown> = Object.fromEntries(new FormData(e.currentTarget));
    if (mode === "reset") values.token = resetToken;
    setBusy(true);
    setError("");
    setMessage("");
    setUnverified(false);
    try {
      const res = await fetch(`/api/auth/${mode}`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(values),
      });
      const data = await res.json();
      if (!res.ok) {
        if (data.unverified) setUnverified(true);
        throw new Error(data.error ?? "Something went wrong.");
      }
      if (mode === "login" || data.signedIn) {
        window.location.href = "/dashboard";
        return;
      }
      if (mode === "signup") {
        setMode("check-email");
        setMessage(data.message);
      } else if (mode === "forgot") setMessage(data.message);
      else if (mode === "reset") {
        go("login");
        setMessage("Password changed. Sign in with your new password.");
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : "Something went wrong.");
    } finally {
      setBusy(false);
    }
  }

  if (signupsClosed && mode === "signup") return <WaitlistForm onSignIn={() => (window.location.href = "/login")} />;

  if (mode === "check-email") {
    return (
      <div className="auth-form">
        <div className="mail-icon" aria-hidden="true">
          <svg width="28" height="28" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
            <rect x="3" y="5" width="18" height="14" rx="2" />
            <path d="m3 7 9 6 9-6" />
          </svg>
        </div>
        <h1 className="auth-title">{titles[mode]}</h1>
        <p className="auth-sub">{message}</p>
        <p className="note">You can't sign in until your email is confirmed. The link works for 24 hours. No email? Check spam, or resend it.</p>
        <div className="mail-links">
          <a href="https://mail.google.com" target="_blank" rel="noopener noreferrer">
            Open Gmail ↗
          </a>
          <a href="https://outlook.live.com/mail" target="_blank" rel="noopener noreferrer">
            Open Outlook ↗
          </a>
        </div>
        <div className="btn-row">
          <a className="button" href="/login">
            Go to sign in
          </a>
          <button type="button" className="secondary" disabled={busy} onClick={resend}>
            Resend email
          </button>
        </div>
      </div>
    );
  }

  return (
    <form key={mode} onSubmit={submit} className="auth-form">
      <h1 className="auth-title">{titles[mode]}</h1>
      {subtitles[mode] && <p className="auth-sub">{subtitles[mode]}</p>}
      {message && <p className="success">{message}</p>}

      {mode !== "reset" && (
        <label>
          Email
          <input name="email" type="email" required autoComplete="email" value={email} onChange={(e) => setEmail(e.target.value)} />
        </label>
      )}
      {mode !== "forgot" && (
        <label>
          <span className="label-row">
            {mode === "reset" ? "New password" : "Password"}
            {mode === "login" && (
              <button type="button" className="link" onClick={() => go("forgot")}>
                Forgot password?
              </button>
            )}
          </span>
          <input
            name="password"
            type="password"
            required
            minLength={8}
            placeholder={mode === "login" ? "" : "At least 8 characters"}
            autoComplete={mode === "login" ? "current-password" : "new-password"}
          />
        </label>
      )}

      {error && (
        <p className="error">
          {error}{" "}
          {unverified && (
            <button type="button" className="link" disabled={busy} onClick={resend}>
              Resend email
            </button>
          )}
        </p>
      )}

      <button type="submit" className="full" disabled={busy}>
        {busy
          ? "Please wait..."
          : ({ signup: "Create account", login: "Sign in", forgot: "Send reset link", reset: "Change password" } as Record<string, string>)[mode]}
      </button>

      <p className="auth-switch">
        {mode === "signup" && (
          <>
            Already have an account? <a href="/login">Sign in</a>
          </>
        )}
        {mode === "login" && (
          <>
            New to Lead Radar? <a href="/signup">Create an account</a>
          </>
        )}
        {(mode === "forgot" || mode === "reset") && (
          <button type="button" className="link" onClick={() => go("login")}>
            Back to sign in
          </button>
        )}
      </p>
      {mode === "signup" && (
        <p className="note small-print">
          By creating an account you agree to the <a href="/terms">Terms</a> and <a href="/privacy">Privacy</a> policy.
        </p>
      )}
    </form>
  );
}
