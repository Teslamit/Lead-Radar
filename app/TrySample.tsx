"use client";

import { useEffect, useRef, useState } from "react";
import { pollJob, rememberJob, savedJob, type JobStage } from "./pollJob";
import CommunitiesField from "./CommunitiesField";
import KeywordHint from "./KeywordHint";
import LeadCard from "./LeadCard";
import SearchProgress from "./SearchProgress";
import SiteFill from "./SiteFill";
import { ScoreBadge } from "./ui";
import type { LeadWithDraft } from "@/lib/types";

// The form starts filled with an example, so one click shows what a result looks like.
const EXAMPLE = {
  product: "I automate invoicing for freelancers",
  audience: "Freelance designers and consultants",
  keywords: "invoicing, late payments, freelancer",
  communities: "freelance",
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


type Result = { lead: LeadWithDraft | null; total: number; sample: boolean; triesLeft: number };

// The Free plan's dashboard tool: example leads, then up to the plan's monthly samples (1 lead each).
// Only shown to signed-in accounts with a confirmed email (the sample API refuses visitors).
export default function TrySample({ samplesLeft, samplesPerMonth }: { samplesLeft: number; samplesPerMonth: number }) {
  const [formKey, setFormKey] = useState(0);
  // false: the form starts filled with the example; true: it starts empty, for their own product
  const [own, setOwn] = useState(false);
  const formRef = useRef<HTMLFormElement>(null);
  const [loading, setLoading] = useState(false);
  const [stage, setStage] = useState<JobStage>("collecting");
  const [error, setError] = useState("");
  const [left, setLeft] = useState(samplesLeft);
  const [result, setResult] = useState<Result | null>(null);
  const [draft, setDraft] = useState("");
  // the example slider: the cards sit side by side and the arrows scroll one card across
  const slidesRef = useRef<HTMLDivElement>(null);
  const [slide, setSlide] = useState(0);

  // "Try with your own keywords": empty the form, bring it into view and put the cursor in it.
  function tryOwn() {
    setOwn(true);
    setFormKey((k) => k + 1);
    setTimeout(() => {
      formRef.current?.scrollIntoView({ behavior: "smooth", block: "center" });
      formRef.current?.querySelector("textarea")?.focus({ preventScroll: true });
    }, 60);
  }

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
      setLeft(data.triesLeft);
      setDraft(data.lead?.draft ?? "");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Something went wrong.");
    } finally {
      rememberJob("lr_sample_job", null);
      setLoading(false);
    }
  }

  // A sample that was running when the page was refreshed picks up where it was.
  useEffect(() => {
    const saved = savedJob("lr_sample_job");
    if (saved) waitFor(saved);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  async function submit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setLoading(true);
    setError("");
    setResult(null);
    try {
      const res = await fetch("/api/sample", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(Object.fromEntries(new FormData(e.currentTarget))),
      });
      const data = await res.json();
      if (data.limitReached) setLeft(0);
      if (!res.ok) throw new Error(data.error ?? "Something went wrong.");
      setLeft((n) => Math.max(0, n - 1));
      await waitFor(data.jobId);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Something went wrong.");
      setLoading(false);
    }
  }

  const lead = result?.lead;

  return (
    <section id="try">
      <h2 className="section-title">What a strong lead looks like</h2>
      <p className="note">Three examples of strong matches, each with the note drafted for it. Then try a free sample with your own product.</p>

      <div className="illus">
        <p className="illus-label">
          Illustrations: invented people and posts, to show what strong matches look like.{" "}
          <a href="/how-scoring-works">How scores work</a>
        </p>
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
                      <ScoreBadge score={ex.score} />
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
          <div className="try-own">
            <button type="button" onClick={tryOwn}>
              Try with your own keywords
            </button>
          </div>
        </div>
      </div>

      <div className="panel sample-panel">
        <div className="usage">
          <span className="plan-badge">Free samples</span>
          <div className="usage-meter" title={`${left} of ${samplesPerMonth} samples left this month`}>
            <span style={{ width: `${samplesPerMonth ? (100 * left) / samplesPerMonth : 0}%` }} />
          </div>
          <span className="note">
            <b>{left}</b> of {samplesPerMonth} left this month · 1 lead each
          </span>
        </div>
        <form key={formKey} ref={formRef} onSubmit={submit}>
          <SiteFill />
          <label>
            <span className="field-num">1</span> What my product does
            <textarea name="product" required defaultValue={own ? "" : EXAMPLE.product} placeholder={own ? "e.g. " + EXAMPLE.product : undefined} />
          </label>
          <label>
            <span className="field-num">2</span> Who it's for
            <textarea name="audience" required defaultValue={own ? "" : EXAMPLE.audience} placeholder={own ? "e.g. " + EXAMPLE.audience : undefined} />
          </label>
          <label>
            <span className="field-num">3</span> 3 keywords <span className="note">(separated by commas)</span>
            <input name="keywords" required defaultValue={own ? "" : EXAMPLE.keywords} placeholder={own ? "e.g. " + EXAMPLE.keywords : undefined} />
          </label>
          <KeywordHint />
          <CommunitiesField defaultValue={own ? "" : EXAMPLE.communities} placeholder={own ? "e.g. " + EXAMPLE.communities : undefined} />
          <div className="btn-row">
            <button type="submit" disabled={loading || left === 0}>
              {loading ? (
                <>
                  <span className="spinner" aria-hidden="true" /> Finding your sample…
                </>
              ) : (
                "Show me a sample lead"
              )}
            </button>
            <button
              type="button"
              className="secondary"
              onClick={() => {
                setOwn(false);
                setFormKey((k) => k + 1);
              }}
              disabled={loading}
            >
              Reset example
            </button>
          </div>
        </form>

        {loading && <SearchProgress stage={stage} cards={1} />}
        {error && <p className="error">{error}</p>}

        {result && !loading && (
          <div className="sample-result">
            {result.sample && <p className="note">Sample data: this lead is fake because live search isn't connected.</p>}
            {lead && lead.score < 5 && (
              <p className="hint">
                Heads up: this is the best match we found, and it's a weak one ({lead.score}/10). Most LinkedIn posts are advice and ads, so strong matches are rare. Naming Reddit communities where your buyers ask for help can find more. A full search checks up to 50 posts and shows your 10 best.
              </p>
            )}
            {lead ? <LeadCard lead={lead} draft={draft} onDraft={setDraft} /> : <p>No matching posts this time. Try different keywords.</p>}
          </div>
        )}

        {(result || left === 0) && !loading && (
          <div className="upsell">
            <p>
              <b>{left === 0 ? "You've used this month's free samples." : "This is just a sample."}</b>{" "}
              {lead && result && result.total > 1 ? `It's 1 lead out of the ${result.total} posts we scored for you. ` : ""}
              Upgrade for full searches with your top 10 leads, saved leads, follow-up reminders and CSV download.
            </p>
            <div className="hero-cta">
              <a className="button" href="#pricing">
                See plans
              </a>
            </div>
          </div>
        )}
      </div>
    </section>
  );
}
