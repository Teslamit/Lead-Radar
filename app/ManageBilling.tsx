"use client";

import { useState } from "react";
import { toast } from "./ui";

// Opens Dodo's customer portal (cancel or change the plan, update the card, invoices) in this tab.
export default function ManageBilling({ className = "secondary" }: { className?: string }) {
  const [busy, setBusy] = useState(false);

  async function open() {
    setBusy(true);
    const res = await fetch("/api/billing-portal", { method: "POST" }).catch(() => null);
    const data = await res?.json().catch(() => null);
    if (res?.ok && data?.url) {
      window.location.href = data.url;
      return;
    }
    setBusy(false);
    toast(data?.error ?? "Couldn't open billing. Please try again.", "error");
  }

  return (
    <button type="button" className={className} disabled={busy} onClick={open}>
      {busy ? "Opening…" : "Manage billing"}
    </button>
  );
}
