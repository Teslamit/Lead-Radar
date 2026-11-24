"use client";

import { useEffect, useState } from "react";
import { toCsv } from "@/lib/toCsv";
import AuthPanel from "./AuthPanel";
import KeywordHint from "./KeywordHint";
import SiteFill from "./SiteFill";
import { pollJob, rememberJob, savedJob, type JobStage } from "./pollJob";
import SearchProgress from "./SearchProgress";
import type { LeadWithDraft } from "@/lib/types";

type Me = { email: string; plan: string; planId: string; needsVerification?: boolean };

export default function SearchForm() {
  const [leads, setLeads] = useState<LeadWithDraft[] | null>(null);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);
  const [sample, setSample] = useState(false);
  const [total, setTotal] = useState(0);
  const [copied, setCopied] = useState<number | null>(null);
  const [savedUrls, setSavedUrls] = useState<Set<string>>(new Set()); // post links already in Saved leads
  const [expanded, setExpanded] = useState<Set<string>>(new Set());
  const [left, setLeft] = useState<number | null>(null);
  const [stage, setStage] = useState<JobStage>("collecting");
  const [notify, setNotify] = useState(false);
  const [signupsClosed, setSignupsClosed] = useState(false);
  const [banner, setBanner] = useState("");
  const [askDelete, setAskDelete] = useState(false);
  const [deleteError, setDeleteError] = useState("");

  // undefined = still loading, null = signed out
  const [me, setMe] = useState<Me | null | undefined>(undefined);

  async function refreshMe() {
    const d = await fetch("/api/me")
      .then((r) => r.json())
      .catch(() => null);
    setSignupsClosed(!!d?.signupsClosed);
    setMe(d?.user ? { ...d.user, needsVerification: d.needsVerification } : null);
    setLeft(d?.user ? d.left : null);
    window.dispatchEvent(new Event("lr-auth")); // lets the sample section hide or return (see TrySample)
    return d?.user as Me | null | undefined;
  }

  useEffect(() => {
    refreshMe();
  }, []);

  // The link in the confirmation email sends people back here with ?verified=1 (or 0 if it was no good).
  useEffect(() => {
    const v = new URLSearchParams(window.location.search).get("verified");
    if (v === null) return;
    setBanner(v === "1" ? "Email confirmed. You can search now." : "That confirm link has expired or was already used. Press \"Resend link\" below.");
    window.history.replaceState(null, "", window.location.pathname);
  }, []);

  async function resendVerification() {
    const d = await fetch("/api/auth/resend-verification", { method: "POST" }).then((r) => r.json()).catch(() => null);
    setBanner(d?.message ?? d?.error ?? "Couldn't send the link. Please try again.");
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
    setAskDelete(false);
    setLeads(null);
    setBanner("Your account was deleted.");
    refreshMe();
  }

  // Tells the person their leads are ready if they have switched to another tab.
  function announceReady(count: number) {
    if (!document.hidden) return;
    const original = document.title;
    document.title = "✓ Leads ready | Lead Radar";
    window.addEventListener("focus", () => (document.title = original), { once: true });
    if (notify && "Notification" in window && Notification.permission === "granted") {
      new Notification("Your leads are ready", { body: `${count} leads found. Come back to Lead Radar to see them.` });
    }
  }

  // After paying, the plan changes when Dodo's webhook arrives: check a few times.
  useEffect(() => {
    if (new URLSearchParams(window.location.search).get("checkout") !== "done") return;
    let tries = 0;
    const timer = setInterval(async () => {
      const user = await refreshMe();
      if ((user && user.planId !== "free") || ++tries >= 10) clearInterval(timer);
    }, 3000);
    return () => clearInterval(timer);
  }, []);

  async function signOut() {
    await fetch("/api/auth/logout", { method: "POST" });
    setLeads(null);
    refreshMe();
  }

  function toggleExpanded(url: string) {
    setExpanded((prev) => {
      const next = new Set(prev);
      if (!next.delete(url)) next.add(url);
      return next;
    });
  }

  // Waits for a running search job and shows its leads. Used for a new search and to resume after a refresh.
  async function waitFor(jobId: string) {
    setLoading(true);
    setError("");
    setStage("collecting");
    rememberJob("lr_search_job", jobId);
    try {
      const data = await pollJob<{ leads: LeadWithDraft[]; sample: boolean; total: number; left: number }>(jobId, setStage);
      setLeft(data.left);
      setLeads(data.leads);
      setExpanded(new Set());
      setSample(data.sample);
      setTotal(data.total);
      announceReady(data.leads.length);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Something went wrong.");
      refreshMe(); // a failed search is given back: show the true number left
    } finally {
      rememberJob("lr_search_job", null);
      setLoading(false);
    }
  }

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
      if (res.status === 401) setMe(null);
      if (data.limitReached) setLeft(0);
      if (!res.ok) throw new Error(data.error ?? "Something went wrong.");
      refreshMe(); // the search has been counted
      await waitFor(data.jobId);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Something went wrong.");
      setLoading(false);
    }
  }

  // A search that was running when the page was refreshed or closed picks up where it was.
  useEffect(() => {
    if (!me) return;
    const saved = savedJob("lr_search_job");
    if (saved) waitFor(saved);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [me?.email]);

  function editDraft(i: number, draft: string) {
    setLeads((prev) => prev && prev.map((l, j) => (j === i ? { ...l, draft } : l)));
  }

  // Which of these results are already saved, so the button can say "Saved". Checked again whenever the
  // Saved leads list changes (a lead removed there becomes saveable here again).
  useEffect(() => {
    if (!leads || sample) return;
    const check = () =>
      fetch("/api/leads?urls=1")
        .then((r) => (r.ok ? r.json() : null))
        .then((d) => d && setSavedUrls(new Set<string>(d.urls)))
        .catch(() => {});
    check();
    window.addEventListener("lr-saved", check);
    return () => window.removeEventListener("lr-saved", check);
  }, [leads, sample]);

  async function saveLead(lead: LeadWithDraft) {
    setError("");
    const res = await fetch("/api/leads", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ lead }),
    });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) return setError(data.error ?? "Couldn't save that lead.");
    setSavedUrls((prev) => new Set(prev).add(lead.url));
    window.dispatchEvent(new Event("lr-saved")); // the Saved leads list below refreshes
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

  if (me === undefined) return null;
  // A reset link shows the new-password form even if someone is already signed in.
  const resetLink = new URLSearchParams(window.location.search).has("reset");
  if (me === null || resetLink) return <AuthPanel onDone={refreshMe} signupsClosed={signupsClosed} />;

  return (
    <>
      {banner && <p className="hint">{banner}</p>}
      {me.needsVerification && (
        <p className="paywall">
          Please confirm your email address to start searching. We sent a link to {me.email}.{" "}
          <button type="button" className="link" onClick={resendVerification}>
            Resend link
          </button>
        </p>
      )}
      <p className="note account">
        {me.email} · {me.plan} plan ·{" "}
        <button type="button" className="link" onClick={signOut}>
          Sign out
        </button>{" "}
        ·{" "}
        <button type="button" className="link" onClick={() => setAskDelete((v) => !v)}>
          Delete account
        </button>
      </p>
      {askDelete && (
        <form onSubmit={deleteAccount} className="danger-box">
          <p>This permanently deletes your account and everything we keep about it. Type your password to confirm.</p>
          <input name="password" type="password" required autoComplete="current-password" aria-label="Password" />
          <div className="btn-row">
            <button type="submit" className="danger">
              Delete my account
            </button>
            <button type="button" className="secondary" onClick={() => setAskDelete(false)}>
              Cancel
            </button>
          </div>
          {deleteError && <p className="error">{deleteError}</p>}
        </form>
      )}
      <form onSubmit={search}>
        <SiteFill />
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
          <input name="keywords" required placeholder="e.g. invoicing, late payments, freelancer" />
        </label>
        <KeywordHint />
        <label className="check">
          <input
            type="checkbox"
            checked={notify}
            onChange={(e) => {
              setNotify(e.target.checked);
              if (e.target.checked && "Notification" in window && Notification.permission === "default") Notification.requestPermission();
            }}
          />
          Notify me when my leads are ready (a search can take a few minutes)
        </label>
        <button type="submit" disabled={loading || left === 0 || !!me.needsVerification}>
          {loading ? "Searching..." : "Find leads"}
        </button>
        {left !== null && left > 0 && (
          <p className="note">
            {left} {left === 1 ? "search" : "searches"} left. <a href="#pricing">See pricing</a>
          </p>
        )}
      </form>

      {loading && <SearchProgress stage={stage} />}

      {left === 0 && (
        <p className="paywall">
          You've used all your searches. <a href="#pricing">Choose a plan below</a> to keep finding leads.
        </p>
      )}
      {error && left !== 0 && <p className="error">{error}</p>}

      {leads && (
        <section>
          <div className="results-bar">
            <p className="note">
              {sample ? "Sample data: these 5 leads are fake." : `Top ${leads.length} of ${total} recent posts.`}{" "}
              <a href="/how-scoring-works">How scores work</a>
            </p>
            <button type="button" className="secondary" onClick={downloadCsv}>
              Download CSV
            </button>
          </div>
          {leads.length === 0 && <p>No matching posts found. Try different keywords.</p>}
          {leads.map((lead, i) => (
            <article className="card" key={lead.url}>
              <div className="card-top">
                <div>
                  <h2>{lead.name}</h2>
                  <p className="headline">{lead.headline || (lead.postedAt ? `Posted ${lead.postedAt}` : "")}</p>
                  {lead.reason && <p className="reason">{lead.reason}</p>}
                </div>
                <span className="score" title="Fit score">
                  {lead.score}/10
                </span>
              </div>
              <p className={expanded.has(lead.url) ? "snippet" : "snippet clamped"}>“{lead.post}”</p>
              {(lead.post.length > 240 || lead.post.split("\n").length > 4) && (
                <button type="button" className="link" onClick={() => toggleExpanded(lead.url)}>
                  {expanded.has(lead.url) ? "Show less" : "Show more"}
                </button>
              )}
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
                {lead.profileUrl && (
                  <a className="button secondary" href={lead.profileUrl} target="_blank" rel="noopener noreferrer">
                    View profile
                  </a>
                )}
                {!sample && (
                  <button type="button" className="secondary" disabled={savedUrls.has(lead.url)} onClick={() => saveLead(lead)}>
                    {savedUrls.has(lead.url) ? "Saved ✓" : "Save"}
                  </button>
                )}
              </div>
            </article>
          ))}
        </section>
      )}
    </>
  );
}
