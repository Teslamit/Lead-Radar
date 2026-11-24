"use client";

import { useState } from "react";
import WaitlistForm from "./WaitlistForm";

type Mode = "login" | "signup" | "forgot" | "reset";

const titles: Record<Mode, string> = {
  signup: "Create your free account",
  login: "Sign in",
  forgot: "Reset your password",
  reset: "Choose a new password",
};

export default function AuthPanel({ onDone, signupsClosed = false }: { onDone: () => void; signupsClosed?: boolean }) {
  // A reset link opens the page with ?reset=<token>. This panel only renders in the browser.
  const [resetToken] = useState(() => new URLSearchParams(window.location.search).get("reset") ?? "");
  const [mode, setMode] = useState<Mode>(resetToken ? "reset" : "signup");
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");
  const [busy, setBusy] = useState(false);

  function go(next: Mode) {
    setMode(next);
    setError("");
    setMessage("");
  }

  async function submit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const form = new FormData(e.currentTarget);
    const values: Record<string, unknown> = Object.fromEntries(form);
    if (mode === "reset") values.token = resetToken;
    setBusy(true);
    setError("");
    setMessage("");
    try {
      const res = await fetch(`/api/auth/${mode}`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(values),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error ?? "Something went wrong.");
      if (mode === "forgot") setMessage(data.message);
      else if (mode === "reset") {
        window.history.replaceState(null, "", window.location.pathname);
        go("login");
        setMessage("Password changed. Sign in with your new password.");
      } else onDone();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Something went wrong.");
    } finally {
      setBusy(false);
    }
  }

  if (signupsClosed && mode === "signup") return <WaitlistForm onSignIn={() => go("login")} />;

  return (
    <form key={mode} onSubmit={submit}>
      <h2 className="section-title">{titles[mode]}</h2>
      {mode === "signup" && <p className="note">Your first 5 searches are free.</p>}
      {mode === "forgot" && <p className="note">Enter your email and we'll send you a link.</p>}
      {message && <p>{message}</p>}

      {mode !== "reset" && (
        <label>
          Email
          <input name="email" type="email" required autoComplete="email" />
        </label>
      )}
      {mode !== "forgot" && (
        <label>
          {mode === "reset" ? "New password" : "Password"} (8+ characters)
          <input
            name="password"
            type="password"
            required
            minLength={8}
            autoComplete={mode === "login" ? "current-password" : "new-password"}
          />
        </label>
      )}

      <div className="btn-row">
        <button type="submit" disabled={busy}>
          {busy
            ? "Please wait..."
            : { signup: "Create account", login: "Sign in", forgot: "Send reset link", reset: "Change password" }[mode]}
        </button>
        {mode === "signup" && (
          <button type="button" className="secondary" onClick={() => go("login")}>
            I already have an account
          </button>
        )}
        {mode === "login" && (
          <>
            <button type="button" className="secondary" onClick={() => go("signup")}>
              Create an account
            </button>
            <button type="button" className="link" onClick={() => go("forgot")}>
              Forgot password?
            </button>
          </>
        )}
        {(mode === "forgot" || mode === "reset") && (
          <button type="button" className="secondary" onClick={() => go("login")}>
            Back to sign in
          </button>
        )}
      </div>
      {error && <p className="error">{error}</p>}
    </form>
  );
}
