"use client";

import { useEffect, useMemo, useState } from "react";
import { savedToCsv } from "@/lib/toCsv";
import { STATUSES, STATUS_LABEL, type SavedLead, type Status } from "@/lib/savedLeads";

const NEW_LIST = "__new__";

// The signed-in person's saved leads: a small dashboard (counts by status, reply rate), filters,
// and one card per lead with status, list, a private note and the draft. Nothing is shown to visitors.
export default function SavedLeads() {
  // undefined = still loading, null = not signed in (nothing is shown)
  const [leads, setLeads] = useState<SavedLead[] | null | undefined>(undefined);
  const [limit, setLimit] = useState(0);
  const [left, setLeft] = useState<number | null>(null);
  const [statusFilter, setStatusFilter] = useState<Status | "all">("all");
  const [listFilter, setListFilter] = useState("all");
  const [expanded, setExpanded] = useState<Set<number>>(new Set());
  const [newListFor, setNewListFor] = useState<number | null>(null);
  const [copied, setCopied] = useState<number | null>(null);
  const [error, setError] = useState("");

  async function load() {
    // ask who is signed in first, so visitors never trigger a "not signed in" error from the leads request
    const me = await fetch("/api/me").then((r) => r.json()).catch(() => null);
    if (!me?.user) return setLeads(null);
    setLeft(me.left);
    const res = await fetch("/api/leads").catch(() => null);
    if (!res || !res.ok) return setLeads(null); // e.g. email not confirmed yet
    const data = await res.json();
    setLeads(data.leads);
    setLimit(data.limit);
  }

  useEffect(() => {
    load();
    // the search form announces sign-in / sign-out ("lr-auth") and each Save ("lr-saved")
    window.addEventListener("lr-auth", load);
    window.addEventListener("lr-saved", load);
    return () => {
      window.removeEventListener("lr-auth", load);
      window.removeEventListener("lr-saved", load);
    };
  }, []);

  const list = leads ?? [];
  const counts = useMemo(() => {
    const c = Object.fromEntries(STATUSES.map((s) => [s, 0])) as Record<Status, number>;
    for (const l of list) c[l.status]++;
    return c;
  }, [list]);
  const lists = useMemo(() => [...new Set(list.map((l) => l.list))].sort((a, b) => a.localeCompare(b)), [list]);

  if (!leads) return null;

  // Of the leads they have contacted (or moved past contacted), how many replied or were won: their own tracking.
  const contacted = counts.contacted + counts.replied + counts.won;
  const answered = counts.replied + counts.won;
  const shown = list.filter((l) => (statusFilter === "all" || l.status === statusFilter) && (listFilter === "all" || l.list === listFilter));

  async function change(id: number, changes: Partial<Pick<SavedLead, "status" | "note" | "list" | "draft">>) {
    setError("");
    const res = await fetch(`/api/leads/${id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(changes),
    });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) return setError(data.error ?? "Couldn't save that change.");
    setLeads((prev) => prev && prev.map((l) => (l.id === id ? data.lead : l)));
  }

  async function removeOne(id: number) {
    setError("");
    const res = await fetch(`/api/leads/${id}`, { method: "DELETE" });
    if (!res.ok) return setError("Couldn't remove that lead.");
    setLeads((prev) => prev && prev.filter((l) => l.id !== id));
    window.dispatchEvent(new Event("lr-saved")); // the result cards above can offer Save again
  }

  async function removeAll() {
    if (!window.confirm(`Delete all ${list.length} saved leads? This can't be undone.`)) return;
    setError("");
    const res = await fetch("/api/leads", { method: "DELETE" });
    if (!res.ok) return setError("Couldn't delete your saved leads.");
    setLeads([]);
    setStatusFilter("all");
    setListFilter("all");
    window.dispatchEvent(new Event("lr-saved"));
  }

  function downloadCsv() {
    const blob = new Blob(["﻿" + savedToCsv(list)], { type: "text/csv;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = "lead-radar-saved.csv";
    a.click();
    URL.revokeObjectURL(url);
  }

  async function copy(id: number, button: HTMLElement) {
    // copy what is in the draft box right now, even if it hasn't been saved yet
    const box = button.closest("article")?.querySelector<HTMLTextAreaElement>("textarea.draft");
    await navigator.clipboard.writeText(box?.value ?? "");
    setCopied(id);
    setTimeout(() => setCopied(null), 1500);
  }

  function toggleExpanded(id: number) {
    setExpanded((prev) => {
      const next = new Set(prev);
      if (!next.delete(id)) next.add(id);
      return next;
    });
  }

  return (
    <section id="saved">
      <h2 className="section-title">Saved leads</h2>
      <p className="note">The leads you saved, with your own status and notes. Only you can see them.</p>

      <div className="stats">
        <div className="stat"><b>{list.length}</b><span>Saved (max {limit})</span></div>
        <div className="stat"><b>{counts.new}</b><span>New</span></div>
        <div className="stat"><b>{counts.contacted}</b><span>Contacted</span></div>
        <div className="stat"><b>{counts.replied}</b><span>Replied</span></div>
        <div className="stat"><b>{counts.won}</b><span>Won</span></div>
        {left !== null && <div className="stat"><b>{left}</b><span>Searches left</span></div>}
      </div>
      {contacted > 0 && (
        <p className="note saved-rate">
          {answered} of {contacted} contacted {contacted === 1 ? "lead has" : "leads have"} replied ({Math.round((100 * answered) / contacted)}%). This comes from the statuses you set.
        </p>
      )}

      {list.length === 0 ? (
        <p className="note saved-empty">No saved leads yet. Press Save on a lead in your results and it will appear here.</p>
      ) : (
        <>
          <div className="saved-bar" role="group" aria-label="Filter by status">
            <button type="button" className="chip" aria-pressed={statusFilter === "all"} onClick={() => setStatusFilter("all")}>
              All ({list.length})
            </button>
            {STATUSES.map((s) => (
              <button key={s} type="button" className="chip" aria-pressed={statusFilter === s} onClick={() => setStatusFilter(s)}>
                {STATUS_LABEL[s]} ({counts[s]})
              </button>
            ))}
            {lists.length > 1 && (
              <select aria-label="Filter by list" value={listFilter} onChange={(e) => setListFilter(e.target.value)}>
                <option value="all">All lists</option>
                {lists.map((n) => (
                  <option key={n} value={n}>{n}</option>
                ))}
              </select>
            )}
          </div>
          <div className="saved-tools">
            <button type="button" className="secondary" onClick={downloadCsv}>Download CSV</button>
            <button type="button" className="secondary" onClick={removeAll}>Delete all saved leads</button>
          </div>
          {error && <p className="error">{error}</p>}

          {shown.length === 0 && <p className="note saved-empty">No saved leads match this filter.</p>}
          {shown.map((l) => (
            <article className="card saved-card" key={l.id}>
              <div className="card-top">
                <div>
                  <h2>{l.name}</h2>
                  <p className="headline">{l.headline || (l.postedAt ? `Posted ${l.postedAt}` : "")}</p>
                  {l.reason && <p className="reason">{l.reason}</p>}
                </div>
                <span className="score" title="Fit score">{l.score}/10</span>
              </div>
              <p className={expanded.has(l.id) ? "snippet" : "snippet clamped"}>“{l.post}”</p>
              {(l.post.length > 240 || l.post.split("\n").length > 4) && (
                <button type="button" className="link" onClick={() => toggleExpanded(l.id)}>
                  {expanded.has(l.id) ? "Show less" : "Show more"}
                </button>
              )}

              <div className="saved-controls">
                <label>
                  Status
                  <select value={l.status} onChange={(e) => change(l.id, { status: e.target.value as Status })}>
                    {STATUSES.map((s) => (
                      <option key={s} value={s}>{STATUS_LABEL[s]}</option>
                    ))}
                  </select>
                </label>
                <label>
                  List
                  {newListFor === l.id ? (
                    <input
                      autoFocus
                      maxLength={40}
                      placeholder="New list name, then Enter"
                      onKeyDown={(e) => {
                        if (e.key === "Enter") {
                          e.preventDefault();
                          const name = e.currentTarget.value.trim();
                          setNewListFor(null);
                          if (name) change(l.id, { list: name });
                        }
                        if (e.key === "Escape") setNewListFor(null);
                      }}
                      onBlur={() => setNewListFor(null)}
                    />
                  ) : (
                    <select
                      value={l.list}
                      onChange={(e) => (e.target.value === NEW_LIST ? setNewListFor(l.id) : change(l.id, { list: e.target.value }))}
                    >
                      {lists.map((n) => (
                        <option key={n} value={n}>{n}</option>
                      ))}
                      <option value={NEW_LIST}>+ New list…</option>
                    </select>
                  )}
                </label>
              </div>

              <label>
                My note (only you see this)
                <textarea
                  defaultValue={l.note}
                  maxLength={1000}
                  placeholder="e.g. sent a note on Tuesday, follow up Friday"
                  onBlur={(e) => e.target.value !== l.note && change(l.id, { note: e.target.value })}
                />
              </label>
              <label>
                Draft note
                <textarea
                  className="draft"
                  defaultValue={l.draft}
                  maxLength={1500}
                  onBlur={(e) => e.target.value !== l.draft && change(l.id, { draft: e.target.value })}
                />
              </label>
              <div className="actions">
                <button type="button" onClick={(e) => copy(l.id, e.currentTarget)}>{copied === l.id ? "Copied!" : "Copy"}</button>
                <a className="button secondary" href={l.url} target="_blank" rel="noopener noreferrer">Open post</a>
                {l.profileUrl && (
                  <a className="button secondary" href={l.profileUrl} target="_blank" rel="noopener noreferrer">View profile</a>
                )}
                <button type="button" className="secondary" onClick={() => removeOne(l.id)}>Remove</button>
              </div>
            </article>
          ))}
        </>
      )}
    </section>
  );
}
