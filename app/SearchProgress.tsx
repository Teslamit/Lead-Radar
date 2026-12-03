"use client";

import { useEffect, useState } from "react";
import type { JobStage } from "./pollJob";

// Shows what the search is really doing (the server reports each stage) and how long it has been,
// with a small radar, a bar that fills by stage, tips while people wait, and placeholder cards.
const steps: { stage: JobStage; label: string }[] = [
  { stage: "collecting", label: "Finding recent LinkedIn and Reddit posts and removing job ads" },
  { stage: "scoring", label: "Scoring each post for a real problem" },
  { stage: "drafting", label: "Writing your draft notes" },
];

const tips = [
  "Tip: a note that quotes their post gets read. Keep it short and about them.",
  "Tip: reply within a day or two of the post, while the problem is still fresh.",
  "Tip: press Save on the leads you'll contact, then track who replied.",
  "Tip: short keywords (1 to 3 words) find more posts than long phrases.",
];

export default function SearchProgress({ stage = "collecting", cards = 0 }: { stage?: JobStage; cards?: number }) {
  const [seconds, setSeconds] = useState(0);

  useEffect(() => {
    const timer = setInterval(() => setSeconds((s) => s + 1), 1000);
    return () => clearInterval(timer);
  }, []);

  const current = Math.max(0, steps.findIndex((s) => s.stage === stage));
  // Each stage fills a third of the bar; within a stage it creeps forward so it never looks stuck.
  const pct = Math.min(96, ((current + Math.min(0.9, (seconds % 90) / 90)) / steps.length) * 100);

  return (
    <div className="progress-wrap">
      <div className="progress" role="status" aria-live="polite">
        <div className="progress-head">
          <span className="mini-radar" aria-hidden="true" />
          <div>
            <b>{steps[current].label}…</b>
            <p className="note">
              {Math.floor(seconds / 60)}:{String(seconds % 60).padStart(2, "0")} so far · usually 1 to 3 minutes. You can switch tabs.
            </p>
          </div>
        </div>
        <div className="bar" aria-hidden="true">
          <span style={{ width: `${pct}%` }} />
        </div>
        <ul>
          {steps.map((s, i) => (
            <li key={s.stage} className={i < current ? "done" : i === current ? "active" : ""}>
              <span className="dot">{i < current ? "✓" : i + 1}</span>
              {s.label}
            </li>
          ))}
        </ul>
        <p className="note tip" key={Math.floor(seconds / 8) % tips.length}>
          {tips[Math.floor(seconds / 8) % tips.length]}
        </p>
      </div>
      {Array.from({ length: cards }, (_, i) => (
        <div className="card skeleton" key={i} aria-hidden="true">
          <div className="sk-row">
            <span className="sk sk-avatar" />
            <span className="sk sk-line w40" />
            <span className="sk sk-pill" />
          </div>
          <span className="sk sk-line" />
          <span className="sk sk-line w80" />
          <span className="sk sk-block" />
        </div>
      ))}
    </div>
  );
}
