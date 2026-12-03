"use client";

import { useEffect, useRef, useState } from "react";
import { toCsv } from "@/lib/toCsv";
import CommunitiesField from "./CommunitiesField";
import KeywordHint from "./KeywordHint";
import LeadCard from "./LeadCard";
import SiteFill from "./SiteFill";
import { pollJob, rememberJob, savedJob, type JobStage } from "./pollJob";
import SearchProgress from "./SearchProgress";
import { rememberInputs, savedInputs, toast, type Inputs } from "./ui";
import type { LeadWithDraft } from "@/lib/types";

// What the dashboard already knows when the page is built, so the form shows at once.
export type Me = { email: string; plan: string; planId: string; left: number; limit: number; needsVerification: boolean };

type Filter = "all" | "strong" | "maybe";

export default function SearchForm({ initialMe }: { initialMe: Me }) {
  const [me, setMe] = useState<Me | null>(initialMe);
  const [left, setLeft] = useState(initialMe.left);
  const [leads, setLeads] = useState<LeadWithDraft[] | null>(null);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);
  const [sample, setSample] = useState(false);
  const [total, setTotal] = useState(0);
  const [filter, setFilter] = useState<Filter>("all");
  const [savedUrls, setSavedUrls] = useState<Set<string>>(new Set()); // post links already in Saved leads
  const [stage, setStage] = useState<JobStage>("collecting");
  const [notify, setNotify] = useState(false);
  const [banner, setBanner] = useState("");
  const [prefill, setPrefill] = useState<Inputs | null>(null);
  const [showWelcome, setShowWelcome] = useState(false);
  const formRef = useRef<HTMLFormElement>(null);
  const resultsRef = useRef<HTMLElement>(null);

  async function refreshMe() {
    const d = await fetch("/api/me")
      .then((r) => r.json())
      .catch(() => null);
    if (!d) return null;
    if (!d.user) {
      setMe(null);
      return null;
    }
    const next: Me = { ...d.user, left: d.left, limit: me?.limit ?? initialMe.limit, needsVerification: !!d.needsVerification };
    setMe(next);
    setLeft(d.left);
    return next;
  }

  // The session ended (signed out in another tab, or expired): back to sign-in.
  useEffect(() => {
    if (me === null) window.location.href = "/login";
  }, [me]);

  // First visit: a short welcome. And the answers from a free sample carry over to the first search.
  useEffect(() => {
    try {
      setShowWelcome(!localStorage.getItem("lr_welcome_done"));
    } catch {}
    setPrefill(savedInputs());
  }, []);

  function dismissWelcome() {
    setShowWelcome(false);
    try {
      localStorage.setItem("lr_welcome_done", "1");
    } catch {}
  }

  async function resendVerification() {
    const d = await fetch("/api/auth/resend-verification", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ email: me?.email }),
    })
      .then((r) => r.json())
      .catch(() => null);
    setBanner(d?.message ?? d?.error ?? "Couldn't send the link. Please try again.");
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

  // After paying, the plan is already unlocked (the payment was checked before coming back here).
  // The check below is a safety net in case the page loaded before the database caught up.
  useEffect(() => {
    if (new URLSearchParams(window.location.search).get("checkout") !== "done") return;
    setBanner("Thanks! Your payment went through. Your new plan appears here in a few seconds.");
    let tries = 0;
    const timer = setInterval(async () => {
      const user = await refreshMe();
      if ((user && user.planId !== "free") || ++tries >= 10) {
        clearInterval(timer);
        if (user && user.planId !== "free") setBanner(`You're on the ${user.plan} plan now. Happy hunting!`);
      }
    }, 3000);
    return () => clearInterval(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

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
      setFilter("all");
      setSample(data.sample);
      setTotal(data.total);
      announceReady(data.leads.length);
      toast(data.leads.length ? `${data.leads.length} leads ready, best first` : "Search finished");
      // bring the first result into view once it has rendered
      setTimeout(() => resultsRef.current?.scrollIntoView({ behavior: "smooth", block: "start" }), 80);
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
    const values = Object.fromEntries(new FormData(e.currentTarget)) as Record<string, string>;
    rememberInputs({ product: values.product ?? "", audience: values.audience ?? "", keywords: values.keywords ?? "", communities: values.communities ?? "" });
    dismissWelcome();
    setLoading(true);
    setError("");
    setLeads(null);
    try {
      const res = await fetch("/api/search", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(values),
      });
      const data = await res.json();
      if (res.status === 401) setMe(null);
      if (data.limitReached) setLeft(0);
      if (!res.ok) throw new Error(data.error ?? "Something went wrong.");
      setLeft((n) => Math.max(0, n - 1)); // the search has been counted
      await waitFor(data.jobId);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Something went wrong.");
      setLoading(false);
    }
  }

  // A search that was running when the page was refreshed or closed picks up where it was.
  useEffect(() => {
    const saved = savedJob("lr_search_job");
    if (saved) waitFor(saved);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  function editDraft(url: string, draft: string) {
    setLeads((prev) => prev && prev.map((l) => (l.url === url ? { ...l, draft } : l)));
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
    // only when a new set of results arrives, not on every draft edit
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [leads === null, total, sample]);

  async function saveLead(lead: LeadWithDraft) {
    setError("");
    setSavedUrls((prev) => new Set(prev).add(lead.url)); // show it at once; undone below if it fails
    const res = await fetch("/api/leads", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ lead }),
    });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) {
      setSavedUrls((prev) => {
        const next = new Set(prev);
        next.delete(lead.url);
        return next;
      });
      return setError(data.error ?? "Couldn't save that lead.");
    }
    toast(`Saved ${lead.name} to your leads`);
    window.dispatchEvent(new Event("lr-saved")); // the Saved leads list below refreshes
  }

  function downloadCsv() {
    if (!leads) return;
    const blob = new Blob(["﻿" + toCsv(leads)], { type: "text/csv;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = "lead-radar.csv";
    a.click();
    URL.revokeObjectURL(url);
  }

  function newSearch() {
    formRef.current?.scrollIntoView({ behavior: "smooth", block: "start" });
    formRef.current?.querySelector("textarea")?.focus({ preventScroll: true });
  }

  if (!me) return null;

  const limit = Math.max(me.limit, left);
  const strong = leads?.filter((l) => l.score >= 7).length ?? 0;
  const maybe = leads?.filter((l) => l.score >= 4 && l.score < 7).length ?? 0;
  const shown = (leads ?? []).filter((l) => filter === "all" || (filter === "strong" ? l.score >= 7 : l.score >= 4 && l.score < 7));

  return (
    <>
      <div className="usage">
        <span className="plan-badge">{me.plan} plan</span>
        <div className="usage-meter" title={`${left} of ${limit} searches left`}>
          <span style={{ width: `${limit ? (100 * left) / limit : 0}%` }} />
        </div>
        <span className="note">
          <b>{left}</b> {left === 1 ? "search" : "searches"} left
        </span>
        <a className="usage-upgrade" href="#pricing">
          Change plan
        </a>
      </div>

      {banner && <p className="success">{banner}</p>}
      {me.needsVerification && (
        <p className="paywall">
          Please confirm your email address to start searching. We sent a link to {me.email}.{" "}
          <button type="button" className="link" onClick={resendVerification}>
            Resend link
          </button>
        </p>
      )}

      {showWelcome && (
        <div className="welcome">
          <button type="button" className="welcome-close" aria-label="Close" onClick={dismissWelcome}>
            ×
          </button>
          <h3>Welcome to Lead Radar 👋</h3>
          <ol>
            <li>
              <b>Describe what you sell</b>, or fill it from your website.
            </li>
            <li>
              <b>Wait 1 to 3 minutes</b> while we read and score recent LinkedIn posts, plus the newest posts in the Reddit communities you name.
            </li>
            <li>
              <b>Edit a draft, copy it</b> and send it yourself on LinkedIn or Reddit. Save the leads you contact.
            </li>
          </ol>
        </div>
      )}
      {prefill && !leads && !loading && <p className="hint">We filled in your answers from last time. Change anything before you search.</p>}

      <form onSubmit={search} ref={formRef} className="search-form" key={prefill ? "prefilled" : "empty"}>
        <SiteFill />
        <label>
          <span className="field-num">1</span> What my product does
          <textarea name="product" required defaultValue={prefill?.product} placeholder="e.g. I automate invoicing for freelancers" />
        </label>
        <label>
          <span className="field-num">2</span> Who it's for
          <textarea name="audience" required defaultValue={prefill?.audience} placeholder="e.g. Freelance designers and consultants" />
        </label>
        <label>
          <span className="field-num">3</span> 3 keywords <span className="note">(separated by commas)</span>
          <input name="keywords" required defaultValue={prefill?.keywords} placeholder="e.g. invoicing, late payments, freelancer" />
        </label>
        <KeywordHint />
        <CommunitiesField defaultValue={prefill?.communities} />
        <label className="check">
          <input
            type="checkbox"
            checked={notify}
            onChange={(e) => {
              setNotify(e.target.checked);
              if (e.target.checked && "Notification" in window && Notification.permission === "default") Notification.requestPermission();
            }}
          />
          Notify me when my leads are ready
        </label>
        <button type="submit" className="full big" disabled={loading || left === 0 || me.needsVerification}>
          {loading ? (
            <>
              <span className="spinner" aria-hidden="true" /> Searching…
            </>
          ) : (
            "Find leads"
          )}
        </button>
      </form>

      {loading && <SearchProgress stage={stage} cards={3} />}

      {left === 0 && !loading && (
        <div className="paywall">
          <b>You've used all your searches.</b> <a href="#pricing">Choose a plan</a> to keep finding leads. Your saved leads stay where they are.
        </div>
      )}
      {error && left !== 0 && <p className="error">{error}</p>}

      {leads && (
        <section className="results" ref={resultsRef}>
          <div className="results-bar">
            <div>
              <h2 className="results-title">{leads.length ? `Your ${leads.length} best leads` : "No matches this time"}</h2>
              <p className="note">
                {sample ? `Sample data: these ${total} leads are fake.` : `From ${total} recent posts, best first.`}{" "}
                <a href="/how-scoring-works">How scores work</a>
              </p>
            </div>
            <div className="btn-row tight">
              <button type="button" className="secondary small" onClick={downloadCsv} disabled={!leads.length}>
                Download CSV
              </button>
              <button type="button" className="secondary small" onClick={newSearch}>
                New search
              </button>
            </div>
          </div>
          {leads.length > 0 && (
            <div className="saved-bar" role="group" aria-label="Filter results">
              <button type="button" className="chip" aria-pressed={filter === "all"} onClick={() => setFilter("all")}>
                All ({leads.length})
              </button>
              <button type="button" className="chip" aria-pressed={filter === "strong"} onClick={() => setFilter("strong")}>
                Strong fit ({strong})
              </button>
              <button type="button" className="chip" aria-pressed={filter === "maybe"} onClick={() => setFilter("maybe")}>
                Possible ({maybe})
              </button>
            </div>
          )}
          {leads.length === 0 && (
            <div className="empty">
              <p>
                <b>No matching posts right now.</b> Try shorter or different keywords: the words people in your market really use.
              </p>
              <button type="button" onClick={newSearch}>
                Try other keywords
              </button>
            </div>
          )}
          {leads.length > 0 && shown.length === 0 && <p className="note saved-empty">No leads in this group. Try another filter.</p>}
          {shown.map((lead, i) => (
            <LeadCard
              key={lead.url}
              lead={lead}
              index={i}
              draft={lead.draft}
              onDraft={(d) => editDraft(lead.url, d)}
              saved={savedUrls.has(lead.url)}
              onSave={sample ? undefined : () => saveLead(lead)}
            />
          ))}
        </section>
      )}

    </>
  );
}
