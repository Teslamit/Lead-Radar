"use client";

import { useState } from "react";
import CancelPlan from "./CancelPlan";
import { toast } from "./ui";

// "Account settings" at the bottom of the dashboard: reminder emails (paid plans) and account deletion.
export default function AccountBox({ email, paid, reminderEmails, hasBilling = false }: { email: string; paid: boolean; reminderEmails: boolean; hasBilling?: boolean }) {
  const [reminders, setReminders] = useState(reminderEmails);
  const [deleteError, setDeleteError] = useState("");

  async function toggleReminders(on: boolean) {
    setReminders(on);
    const res = await fetch("/api/account/settings", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ reminderEmails: on }),
    }).catch(() => null);
    if (!res?.ok) {
      setReminders(!on);
      return toast("Couldn't save that setting. Please try again.", "error");
    }
    toast(on ? "Reminder emails on" : "Reminder emails off");
  }

  async function deleteAccount(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const password = String(new FormData(e.currentTarget).get("password") ?? "");
    setDeleteError("");
    const res = await fetch("/api/account/delete", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ password }),
    });
    const d = await res.json().catch(() => ({}));
    if (!res.ok) return setDeleteError(d.error ?? "Something went wrong.");
    window.location.href = "/";
  }

  return (
    <details className="account-box">
      <summary>Account settings</summary>
      <p className="note">
        Signed in as {email}. Forgot your password? Sign out and use "Forgot password?" on the sign-in page.
      </p>
      {hasBilling && (
        <div className="billing-row">
          <div>
            <b>Billing</b>
            <p className="note">Cancel your plan here. To switch between Starter and Pro, choose the other plan under Plans. Payments are handled by Razorpay.</p>
          </div>
          <CancelPlan />
        </div>
      )}
      {paid && (
        <label className="check">
          <input type="checkbox" checked={reminders} onChange={(e) => toggleReminders(e.target.checked)} />
          Email me when a lead I contacted is due a follow-up (at most once a day)
        </label>
      )}
      <form onSubmit={deleteAccount} className="danger-box">
        <p>
          <b>Delete account.</b> This permanently deletes your account and everything we keep about it. Type your password to confirm.
        </p>
        <input name="password" type="password" required autoComplete="current-password" aria-label="Password" />
        <div className="btn-row">
          <button type="submit" className="danger">
            Delete my account
          </button>
        </div>
        {deleteError && <p className="error">{deleteError}</p>}
      </form>
    </details>
  );
}
