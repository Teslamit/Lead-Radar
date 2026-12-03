"use client";

import { useState } from "react";
import { REDDIT_ON } from "@/lib/types";

// Sits at the top of a lead form. The person types their website; the boxes of the form
// (product, audience, keywords, Reddit communities) are filled in for them to check and edit. The address field has no
// name, so it is never sent with the form itself.
export default function SiteFill() {
  const [url, setUrl] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [done, setDone] = useState(false);

  async function fill(button: HTMLElement) {
    if (!url.trim() || busy) return;
    setBusy(true);
    setError("");
    setDone(false);
    try {
      const res = await fetch("/api/profile", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ url }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error ?? "Something went wrong.");
      const form = button.closest("form");
      for (const name of ["product", "audience", "keywords", "communities"] as const) {
        const box = form?.elements.namedItem(name) as HTMLInputElement | HTMLTextAreaElement | null;
        if (box) box.value = data[name] ?? "";
      }
      setDone(true);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Something went wrong.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="site-fill">
      <label htmlFor="site-url">Fill the boxes from my website (optional)</label>
      <div className="site-fill-row">
        <input
          id="site-url"
          type="text"
          inputMode="url"
          autoComplete="url"
          placeholder="e.g. example.com"
          value={url}
          onChange={(e) => setUrl(e.target.value)}
          onKeyDown={(e) => {
            // Enter here fills the boxes; it must not send the whole form
            if (e.key === "Enter") {
              e.preventDefault();
              fill(e.currentTarget);
            }
          }}
        />
        <button type="button" className="secondary" disabled={busy || !url.trim()} onClick={(e) => fill(e.currentTarget)}>
          {busy ? "Reading..." : "Fill it in"}
        </button>
      </div>
      {error && <p className="error">{error}</p>}
      <p className="note">
        {done
          ? `Filled in${REDDIT_ON ? ", including Reddit communities to read" : ""}. Check the boxes and change anything that's off.`
          : `We read that one public page and an AI drafts the boxes${REDDIT_ON ? ", including Reddit communities" : ""}. You can edit them before you search.`}
      </p>
    </div>
  );
}
