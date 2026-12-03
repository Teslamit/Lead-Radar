"use client";

import { useEffect, useState } from "react";

// Small shared pieces of the interface.

// The fit score with a plain-words label, so 8/10 and 3/10 don't look the same at a glance.
export function ScoreBadge({ score }: { score: number }) {
  const tier = score >= 7 ? "strong" : score >= 4 ? "maybe" : "weak";
  const label = { strong: "Strong fit", maybe: "Possible", weak: "Weak" }[tier];
  return (
    <span className={`score ${tier}`} title={`Fit score ${score} out of 10`}>
      {score}/10 <small>{label}</small>
    </span>
  );
}

// toast("Copied") shows a short message at the bottom of the screen. <Toaster /> (in the layout) draws it.
export function toast(message: string, kind: "ok" | "error" = "ok") {
  window.dispatchEvent(new CustomEvent("lr-toast", { detail: { message, kind } }));
}

export function Toaster() {
  const [items, setItems] = useState<{ id: number; text: string; kind: "ok" | "error" }[]>([]);
  useEffect(() => {
    let n = 0;
    const show = (e: Event) => {
      const id = ++n;
      const { message, kind } = (e as CustomEvent).detail;
      setItems((prev) => [...prev.slice(-2), { id, text: String(message), kind }]);
      setTimeout(() => setItems((prev) => prev.filter((t) => t.id !== id)), 2400);
    };
    window.addEventListener("lr-toast", show);
    return () => window.removeEventListener("lr-toast", show);
  }, []);
  return (
    <div className="toasts" role="status" aria-live="polite">
      {items.map((t) => (
        <div key={t.id} className={`toast ${t.kind}`}>
          <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
            {t.kind === "ok" ? <path d="m5 12 5 5 9-10" /> : <path d="M12 7v6M12 17h.01" />}
          </svg>
          {t.text}
        </div>
      ))}
    </div>
  );
}

export async function copyText(text: string) {
  try {
    await navigator.clipboard.writeText(text);
    return toast("Draft copied. Paste it into your message or reply.");
  } catch {
    // Older browsers, or pages where the clipboard is blocked: copy through a hidden text box.
    const box = document.createElement("textarea");
    box.value = text;
    box.style.position = "fixed";
    box.style.opacity = "0";
    document.body.appendChild(box);
    box.select();
    const ok = document.execCommand("copy");
    box.remove();
    toast(ok ? "Draft copied. Paste it into your message or reply." : "Couldn't copy. Select the text and copy it yourself.", ok ? "ok" : "error");
  }
}

// What the person last typed into a lead form, so the sample's answers carry over to their
// first real search after signing up. Kept in this browser only.
const INPUTS_KEY = "lr_inputs";
export type Inputs = { product: string; audience: string; keywords: string; communities?: string };
export function rememberInputs(v: Inputs) {
  try {
    localStorage.setItem(INPUTS_KEY, JSON.stringify(v));
  } catch {}
}
export function savedInputs(): Inputs | null {
  try {
    const v = JSON.parse(localStorage.getItem(INPUTS_KEY) ?? "null");
    return v && typeof v.product === "string" ? v : null;
  } catch {
    return null;
  }
}
