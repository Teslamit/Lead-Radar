"use client";

import { useEffect, useRef, useState } from "react";
import { pollJob, rememberJob, savedJob, type JobStage } from "./pollJob";
import SearchProgress from "./SearchProgress";
import type { LeadWithDraft } from "@/lib/types";

// The form starts filled with an example, so one click shows what a result looks like.
const EXAMPLE = {
  product: "I automate invoicing for freelancers",
  audience: "Freelance designers and consultants",
  keywords: "invoicing, late payments, freelancer",
};

// Invented people and posts, shown only as illustrations of what a strong match looks like.
const ILLUSTRATIONS = [
  {
    name: "Maya Brooks",
    headline: "Founder at Brooks Studio, brand designer",
    score: 9,
    reason: "Says she chases late invoices every week and asks how to fix it.",
    post: "Third week in a row I'm chasing late invoices instead of designing. There has to be a better way to handle billing as a freelancer.",
    draft:
      "Hi Maya, I saw your post: \"Third week in a row I'm chasing late invoices instead of designing.\" I automate invoicing for freelancers. Happy to share a quick idea if that would help, no pressure.",
  },
  {
    name: "Priya Nair",
    headline: "Solo consultant, operations for small clinics",
    score: 9,
    reason: "Says clients keep losing her invoices and asks for a reminder tool.",
    post: "Third time this quarter a client has told me my invoice 'got lost'. I'm a one-person consultancy and I'm tired of being my own collections department. Is there a simple tool that sends payment reminders?",
    draft:
      "Hi Priya, I saw your post: \"Third time this quarter a client has told me my invoice 'got lost'.\" I automate invoicing for freelancers. Happy to share a quick idea if that would help, no pressure.",
  },
  {
    name: "Lena Fischer",
    headline: "Freelance copywriter",
    score: 8,
    reason: "Says her own clients pay 60+ days late and her cash flow is tight this month.",
    post: "Honest question for other freelancers: how do you handle clients who pay 60+ days late? Cash flow is tight this month and I don't want to lose the relationship.",
    draft:
      "Hi Lena, I saw your post: \"Honest question for other freelancers: how do you handle clients who pay 60+ days late?\" I automate invoicing for freelancers. Happy to share a quick idea if that would help, no pressure.",
  },
];

type Me = { email: string; plan: string; planId: string; left: number; sampleLeft: number; sampleLimit: number };
type Result = { lead: LeadWithDraft | null; total: number; sample: boolean; triesLeft: number };

export default function TrySample() {
  // undefined = still loading, null = not signed in
  const [me, setMe] = useState<Me | null | undefined>(undefined);
  const [formKey, setFormKey] = useState(0);
  const [loading, setLoading] = useState(false);
  const [stage, setStage] = useState<JobStage>("collecting");
  const [error, setError] = useState("");
  const [limitReached, setLimitReached] = useState(false);
  const [result, setResult] = useState<Result | null>(null);
  const [draft, setDraft] = useState("");
  const [copied, setCopied] = useState(false);
  // the example slider: the cards sit side by side and the arrows scroll one card across
  const slidesRef = useRef<HTMLDivElement>(null);
  const [slide, setSlide] = useState(0);

  // While a click-started slide is gliding, ignore the scroll events it causes, so the dots and
  // arrows don't flicker back to the old card halfway across.
  const gliding = useRef(false);

  function slideTo(index: number) {
    const el = slidesRef.current;
    if (!el) return;
    const target = Math.max(0, Math.min(ILLUSTRATIONS.length - 1, index));
    setSlide(target); // the arrows and dots change at once
    gliding.current = true;
    el.scrollTo({ left: target * el.clientWidth, behavior: "smooth" });
    setTimeout(() => (gliding.current = false), 800);
  }

  useEffect(() => {
    fetch("/api/me")
      .then((r) => r.json())
      .then((d) => setMe(d.user ? { ...d.user, left: d.left, sampleLeft: d.sampleLeft, sampleLimit: d.sampleLimit } : null))
      .catch(() => setMe(null));
  }, []);

  // Waits for a running sample job and shows its lead. Also used to resume after a refresh.
  async function waitFor(jobId: string) {
    setLoading(true);
    setError("");
    setResult(null);
    setStage("collecting");
    rememberJob("lr_sample_job", jobId);
    try {
      const data = await pollJob<Result>(jobId, setStage);
      setResult(data);
      setDraft(data.lead?.draft ?? "");
      setMe((m) => (m ? { ...m, sampleLeft: data.triesLeft } : m));
    } catch (err) {
      setError(err instanceof Error ? err.message : "Something went wrong.");
      refreshAllowance(); // a failed sample is given back
    } finally {
      rememberJob("lr_sample_job", null);
      setLoading(false);
    }
  }

  function refreshAllowance() {
    fetch("/api/me")
      .then((r) => r.json())
      .then((d) => d.user && setMe({ ...d.user, left: d.left, sampleLeft: d.sampleLeft, sampleLimit: d.sampleLimit }))
      .catch(() => {});
  }

  async function submit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const form = new FormData(e.currentTarget);
    setLoading(true);
    setError("");
    setResult(null);
    try {
      const res = await fetch("/api/sample", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(Object.fromEntries(form)),
      });
      const data = await res.json();
      if (data.limitReached) setLimitReached(true);
      if (!res.ok) throw new Error(data.error ?? "Something went wrong.");
      refreshAllowance(); // the try has been counted
      await waitFor(data.jobId);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Something went wrong.");
      setLoading(false);
    }
  }

  // A sample that was running when the page was refreshed picks up where it was.
  useEffect(() => {
    if (me === undefined) return;
    const saved = savedJob("lr_sample_job");
    if (saved) waitFor(saved);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [me === undefined]);

  async function copy() {
    await navigator.clipboard.writeText(draft);
    setCopied(true);
    setTimeout(() => setCopied(false), 1500);
  }

  if (me === undefined) return null;

  const lead = result?.lead;
  const outOfSamples = limitReached || (!!me && me.sampleLeft === 0);

  return (
    <section id="try">
      <h2 className="section-title">Try a free sample</h2>
      {me ? (
        <p className="note">
          See one real, scored lead and its draft note without using a full search. Your {me.plan} plan includes {me.sampleLimit} samples a month; you have {me.sampleLeft} left. The form below is an example: change it to your own product.
        </p>
      ) : (
        <p className="note">
          See one real, scored lead and its draft note. The form below is an example: change it to your own product, then
          enter your email. You can run up to 2 samples.
        </p>
      )}

      <div className="illus">
        <p className="illus-label">Illustrations: invented people and posts, to show what strong matches look like</p>
        <div className="slider" role="region" aria-roledescription="carousel" aria-label="Example leads">
          <div className="slider-stage">
            <button type="button" className="slider-arrow slider-prev" aria-label="Previous example" disabled={slide === 0} onClick={() => slideTo(slide - 1)}>
              ‹
            </button>
            <div
              className="slides"
              ref={slidesRef}
              onScroll={(e) => {
                // swiping with a finger or trackpad also moves the dots
                if (!gliding.current) setSlide(Math.round(e.currentTarget.scrollLeft / e.currentTarget.clientWidth));
              }}
            >
              {ILLUSTRATIONS.map((ex, i) => (
                <div className="slide" key={ex.name} aria-label={`Example ${i + 1} of ${ILLUSTRATIONS.length}`}>
                  <article className="card">
                    <div className="card-top">
                      <div>
                        <h2>{ex.name}</h2>
                        <p className="headline">{ex.headline}</p>
                        <p className="reason">{ex.reason}</p>
                      </div>
                      <span className="score">{ex.score}/10</span>
                    </div>
                    <p className="snippet">“{ex.post}”</p>
                    <p className="draft-preview">{ex.draft}</p>
                  </article>
                </div>
              ))}
            </div>
            <button
              type="button"
              className="slider-arrow slider-next"
              aria-label="Next example"
              disabled={slide === ILLUSTRATIONS.length - 1}
              onClick={() => slideTo(slide + 1)}
            >
              ›
            </button>
          </div>
          <div className="slider-dots">
            {ILLUSTRATIONS.map((ex, i) => (
              <button
                type="button"
                key={ex.name}
                className={i === slide ? "dot-btn active" : "dot-btn"}
                aria-label={`Show example ${i + 1}`}
                aria-current={i === slide}
                onClick={() => slideTo(i)}
              />
            ))}
          </div>
        </div>
      </div>

      <form key={formKey} onSubmit={submit}>
        <label>
          What my product does
          <textarea name="product" required defaultValue={EXAMPLE.product} />
        </label>
        <label>
          Who it's for
          <textarea name="audience" required defaultValue={EXAMPLE.audience} />
        </label>
        <label>
          3 keywords (separated by commas)
          <input name="keywords" required defaultValue={EXAMPLE.keywords} />
        </label>
        {!me && (
          <>
            <label>
              Your email
              <input name="email" type="email" required autoComplete="email" placeholder="you@example.com" />
            </label>
            <p className="note">
              We keep your email to limit samples and to tell you about Lead Radar. See our <a href="/privacy">Privacy</a> page.
            </p>
          </>
        )}
        <button type="submit" disabled={loading || outOfSamples}>
          {loading ? "Finding your sample..." : "Show me a sample lead"}
        </button>{" "}
        <button type="button" className="secondary" onClick={() => setFormKey((k) => k + 1)} disabled={loading}>
          Reset example
        </button>
      </form>

      {loading && <SearchProgress stage={stage} />}
      {error && <p className="error">{error}</p>}

      {result && !loading && (
        <div className="sample-result">
          {result.sample && <p className="note">Sample data: this lead is fake because live search isn't connected.</p>}
          {lead && lead.score < 5 && (
            <p className="hint">
              Heads up: this is the best match we found, and it's a weak one ({lead.score}/10). LinkedIn search mostly returns
              advice and ads, so strong matches are rare. A full search checks up to 50 posts and shows your 10 best.
            </p>
          )}
          {lead ? (
            <article className="card">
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
              <p className="snippet clamped">“{lead.post}”</p>
              <textarea
                className="draft"
                value={draft}
                onChange={(e) => setDraft(e.target.value)}
                aria-label={`Draft note for ${lead.name}`}
              />
              <div className="actions">
                <button type="button" onClick={copy}>
                  {copied ? "Copied!" : "Copy"}
                </button>
                <a className="button secondary" href={lead.url} target="_blank" rel="noopener noreferrer">
                  Open post
                </a>
              </div>
            </article>
          ) : (
            <p>No matching posts this time. Try different keywords.</p>
          )}

          <div className="upsell">
            <p>
              <b>This is just a sample.</b>
              {lead && result.total > 1
                ? ` It's 1 lead out of the ${result.total} posts we scored for you.`
                : " It shows one lead only."}{" "}
              {!me
                ? "Create a free account for 5 full searches, each with your top 10 leads, or choose a plan for more."
                : me.planId === "free"
                  ? "Run a full search below for your top 10 leads, or choose a plan for more searches."
                  : "Run a full search below for your top 10 leads."}
            </p>
            <div className="hero-cta">
              <a className="button" href="#app">
                {me ? "Run a full search" : "Create free account"}
              </a>
              {(!me || me.planId === "free") && (
                <a className="button secondary" href="#pricing">
                  See pricing
                </a>
              )}
            </div>
            <p className="note">
              {result.triesLeft > 0
                ? `You have ${result.triesLeft} free ${result.triesLeft === 1 ? "sample" : "samples"} left${me ? " this month" : ""}.`
                : me
                  ? "That was your last free sample this month."
                  : "That was your last free sample."}
            </p>
          </div>
        </div>
      )}

      {outOfSamples && !result && (
        <div className="upsell">
          <p>
            <b>{me ? "You've used this month's free samples." : "You've used your free samples."}</b>{" "}
            {me
              ? "Run a full search for your top 10 leads, or choose a plan for more samples."
              : "Create a free account for 5 full searches with your top 10 leads each."}
          </p>
          <div className="hero-cta">
            <a className="button" href="#app">
              {me ? "Run a full search" : "Create free account"}
            </a>
            {(!me || me.planId !== "pro") && (
              <a className="button secondary" href="#pricing">
                See pricing
              </a>
            )}
          </div>
        </div>
      )}
    </section>
  );
}
