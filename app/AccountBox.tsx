"use client";

import { useState } from "react";
import { PAID_DAYS } from "@/lib/plans";
import { toast } from "./ui";

// "Account settings" at the bottom of the dashboard: the paid plan's end date, reminder emails
// (paid plans) and account deletion.
export default function AccountBox({ email, paid, reminderEmails, planName = "", paidUntil = "" }: { email: string; paid: boolean; reminderEmails: boolean; planName?: string; paidUntil?: string }) {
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
      {paid && paidUntil && (
        <div className="billing-row">
          <div>
            <b>Billing</b>
            <p className="note">
              {planName} plan, paid until {paidUntil}. It doesn't renew by itself, so there's nothing to cancel: it goes back to Free after
              that date. To keep it, choose "Add {PAID_DAYS} days" under Plans. Payments are handled by Razorpay.
            </p>
          </div>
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
          <b>Delete account.</b> This permanently deletes your account and everything we keep about it{paid ? ", and ends your paid plan" : ""}. Type your password to confirm.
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
