"use client";

import { useState } from "react";
import { toCsv } from "@/lib/toCsv";
import type { LeadWithDraft } from "@/lib/types";

export default function SearchForm() {
  const [leads, setLeads] = useState<LeadWithDraft[] | null>(null);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);
  const [copied, setCopied] = useState<number | null>(null);

  async function search(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const form = new FormData(e.currentTarget);
    setLoading(true);
    setError("");
    try {
      const res = await fetch("/api/search", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(Object.fromEntries(form)),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error ?? "Something went wrong.");
      setLeads(data.leads);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Something went wrong.");
    } finally {
      setLoading(false);
    }
  }

  function editDraft(i: number, draft: string) {
    setLeads((prev) => prev && prev.map((l, j) => (j === i ? { ...l, draft } : l)));
  }

  async function copy(i: number, text: string) {
    await navigator.clipboard.writeText(text);
    setCopied(i);
    setTimeout(() => setCopied(null), 1500);
  }

  function downloadCsv() {
    if (!leads) return;
    const blob = new Blob(["\uFEFF" + toCsv(leads)], { type: "text/csv;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = "lead-radar.csv";
    a.click();
    URL.revokeObjectURL(url);
  }

  return (
    <>
      <form onSubmit={search}>
        <label>
          What my product does
          <textarea name="product" required placeholder="e.g. I automate invoicing for freelancers" />
        </label>
        <label>
          Who it's for
          <textarea name="audience" required placeholder="e.g. Freelance designers and consultants" />
        </label>
        <label>
          3 keywords (separated by commas)
          <input name="keywords" required placeholder="e.g. invoices, billing, freelancer" />
        </label>
        <button type="submit" disabled={loading}>
          {loading ? "Searching..." : "Find leads"}
        </button>
      </form>

      {error && <p className="error">{error}</p>}

      {leads && (
        <section>
          <div className="results-bar">
            <p className="note">Sample data: these 5 leads are fake.</p>
            <button type="button" className="secondary" onClick={downloadCsv}>
              Download CSV
            </button>
          </div>
          {leads.map((lead, i) => (
            <article className="card" key={lead.url}>
              <div className="card-top">
                <div>
                  <h2>{lead.name}</h2>
                  <p className="headline">{lead.headline}</p>
                </div>
                <span className="score" title="Fit score">
                  {lead.score}/10
                </span>
              </div>
              <p className="snippet">“{lead.post}”</p>
              <textarea
                className="draft"
                value={lead.draft}
                onChange={(e) => editDraft(i, e.target.value)}
                aria-label={`Draft note for ${lead.name}`}
              />
              <div className="actions">
                <button type="button" onClick={() => copy(i, lead.draft)}>
                  {copied === i ? "Copied!" : "Copy"}
                </button>
                <a className="button secondary" href={lead.url} target="_blank" rel="noopener noreferrer">
                  Open post
                </a>
              </div>
            </article>
          ))}
        </section>
      )}
    </>
  );
}
