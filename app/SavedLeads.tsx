"use client";

import { useEffect, useMemo, useState } from "react";
import { savedToCsv } from "@/lib/toCsv";
import { followUpDraft, FOLLOW_UP_DAYS, isDue, STATUSES, STATUS_LABEL, type SavedLead, type SavedSummary, type Status } from "@/lib/savedLeads";
import { SourceTag } from "./LeadCard";
import { copyText, ScoreBadge, toast } from "./ui";

const NEW_LIST = "__new__";

const dueText = (at: number) => {
  const days = Math.round((at - Date.now()) / 86_400_000);
  if (days <= 0) return "today";
  if (days === 1) return "tomorrow";
  return new Date(at).toLocaleDateString(undefined, { weekday: "short", day: "numeric", month: "short" });
};

// The signed-in person's saved leads: a small dashboard (counts by status, reply rate), filters,
// and one card per lead with status, list, a private note and the draft. The dashboard passes the
// list it read on the server, so it shows at once; it is read again when a lead is saved.
export default function SavedLeads({ initial }: { initial: SavedSummary }) {
  const [leads, setLeads] = useState<SavedLead[] | null>(initial.leads);
  const [limit, setLimit] = useState(initial.limit);
  const [statusFilter, setStatusFilter] = useState<Status | "all">("all");
  const [listFilter, setListFilter] = useState("all");
  const [expanded, setExpanded] = useState<Set<number>>(new Set());
  const [newListFor, setNewListFor] = useState<number | null>(null);
  const [error, setError] = useState("");

  async function load() {
    const res = await fetch("/api/leads").catch(() => null);
    if (!res || !res.ok) return;
    const data = await res.json();
    setLeads(data.leads);
    setLimit(data.limit);
  }

  useEffect(() => {
    // the search results announce each Save ("lr-saved")
    window.addEventListener("lr-saved", load);
    return () => window.removeEventListener("lr-saved", load);
  }, []);

  // Reminders depend on the time and the viewer's date format, so they are worked out in the
  // browser only (the server's version would differ and the page would have to redraw).
  const [now, setNow] = useState<number | null>(null);
  useEffect(() => setNow(Date.now()), [leads]);
  const list = leads ?? [];
  const due = now === null ? [] : list.filter((l) => isDue(l, now));
  const upcoming = now === null ? 0 : list.filter((l) => l.status === "contacted" && l.followUpAt !== null && !isDue(l, now)).length;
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

  async function change(id: number, changes: Partial<Pick<SavedLead, "status" | "note" | "list" | "draft">> & { followUpDays?: number }) {
    setError("");
    const res = await fetch(`/api/leads/${id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(changes),
    });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) return setError(data.error ?? "Couldn't save that change.");
    setLeads((prev) => prev && prev.map((l) => (l.id === id ? data.lead : l)));
    if (changes.status === "contacted") toast("Marked as contacted. We'll remind you to follow up in 3 days.");
    else if (changes.status) toast(`Marked as ${STATUS_LABEL[changes.status].toLowerCase()}`);
    else if (changes.list) toast(`Moved to ${changes.list}`);
    else if (changes.followUpDays === 0) toast("Reminder cleared");
    else if (changes.followUpDays) toast(`We'll remind you ${dueText(data.lead.followUpAt)}`);
  }

  async function removeOne(id: number) {
    setError("");
    const res = await fetch(`/api/leads/${id}`, { method: "DELETE" });
    if (!res.ok) return setError("Couldn't remove that lead.");
    setLeads((prev) => prev && prev.filter((l) => l.id !== id));
    toast("Lead removed");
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

  function copy(button: HTMLElement) {
    // copy what is in the draft box right now, even if it hasn't been saved yet
    const box = button.closest("article")?.querySelector<HTMLTextAreaElement>("textarea.draft");
    copyText(box?.value ?? "");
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
      </div>
      {contacted > 0 && (
        <p className="note saved-rate">
          {answered} of {contacted} contacted {contacted === 1 ? "lead has" : "leads have"} replied ({Math.round((100 * answered) / contacted)}%). This comes from the statuses you set.
        </p>
      )}

      {due.length > 0 && (
        <div className="followups">
          <h3>
            <span className="bell" aria-hidden="true">🔔</span> Follow up today <span className="count">{due.length}</span>
          </h3>
          <p className="note">You contacted these people and haven't marked a reply. A short follow-up is ready to copy.</p>
          {due.map((l) => (
            <FollowUp
              key={l.id}
              lead={l}
              onSnooze={() => change(l.id, { followUpDays: 3 })}
              onDone={() => change(l.id, { followUpDays: 0 })}
              onReplied={() => change(l.id, { status: "replied" })}
            />
          ))}
        </div>
      )}
      {upcoming > 0 && (
        <p className="note saved-rate">
          {upcoming} more follow-up {upcoming === 1 ? "reminder is" : "reminders are"} coming up.
        </p>
      )}

      {list.length === 0 ? (
        <div className="empty saved-empty">
          <span className="empty-icon" aria-hidden="true">☆</span>
          <p>
            <b>No saved leads yet.</b> Press <b>Save lead</b> on a result you want to contact. You can then mark who you wrote to and who replied.
          </p>
        </div>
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
            <article className={`card saved-card status-${l.status}`} key={l.id}>
              <div className="card-top">
                <div>
                  <h2>{l.name}</h2>
                  <p className="headline">
                    <SourceTag url={l.url} />
                    {l.headline || (l.postedAt ? `Posted ${l.postedAt}` : "")}
                  </p>
                  {l.reason && <p className="reason">{l.reason}</p>}
                </div>
                <ScoreBadge score={l.score} />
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

              {l.status === "contacted" && (
                <label className="follow-pick">
                  Follow-up reminder {now !== null && l.followUpAt !== null && <span className="note">(due {dueText(l.followUpAt)})</span>}
                  <select value="" onChange={(e) => e.target.value !== "" && change(l.id, { followUpDays: Number(e.target.value) })}>
                    <option value="">{l.followUpAt !== null ? "Change…" : "Set a reminder…"}</option>
                    {FOLLOW_UP_DAYS.filter((d) => d > 0).map((d) => (
                      <option key={d} value={d}>
                        In {d} {d === 1 ? "day" : "days"}
                      </option>
                    ))}
                    {l.followUpAt !== null && <option value="0">No reminder</option>}
                  </select>
                </label>
              )}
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
                <button type="button" onClick={(e) => copy(e.currentTarget)}>Copy draft</button>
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

// One lead that is due a follow-up: who, the follow-up draft (editable) and what to do next.
function FollowUp({ lead, onSnooze, onDone, onReplied }: { lead: SavedLead; onSnooze: () => void; onDone: () => void; onReplied: () => void }) {
  const [text, setText] = useState(() => followUpDraft(lead));
  return (
    <article className="followup">
      <div className="followup-top">
        <b>{lead.name}</b>
        <span className="note">contacted, no reply yet</span>
      </div>
      <textarea className="draft" value={text} onChange={(e) => setText(e.target.value)} aria-label={`Follow-up note for ${lead.name}`} />
      <div className="actions">
        <button type="button" onClick={() => copyText(text)}>
          Copy follow-up
        </button>
        <a className="button secondary" href={lead.url} target="_blank" rel="noopener noreferrer">
          Open post ↗
        </a>
        <button type="button" className="secondary" onClick={onReplied}>
          They replied
        </button>
        <button type="button" className="secondary" onClick={onSnooze}>
          Remind me in 3 days
        </button>
        <button type="button" className="link" onClick={onDone}>
          Done, no more reminders
        </button>
      </div>
    </article>
  );
}
