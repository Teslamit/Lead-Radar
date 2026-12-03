"use client";

import { useState } from "react";
import { toast } from "./ui";

// Cancels the paid plan through Razorpay (after a confirm). Shown to accounts with a subscription.
export default function CancelPlan({ className = "secondary" }: { className?: string }) {
  const [busy, setBusy] = useState(false);

  async function cancel() {
    if (!window.confirm("Cancel your paid plan? You won't be charged again.")) return;
    setBusy(true);
    const res = await fetch("/api/billing/cancel", { method: "POST" }).catch(() => null);
    const data = await res?.json().catch(() => null);
    setBusy(false);
    if (res?.ok) return toast(data?.message ?? "Cancelled.");
    toast(data?.error ?? "Couldn't cancel right now. Please try again.", "error");
  }

  return (
    <button type="button" className={className} disabled={busy} onClick={cancel}>
      {busy ? "Cancelling…" : "Cancel plan"}
    </button>
  );
}
