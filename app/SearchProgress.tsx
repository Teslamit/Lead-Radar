"use client";

import { useEffect, useState } from "react";
import type { JobStage } from "./pollJob";

// Shows what the search is really doing (the server reports each stage) and how long it has been.
const steps: { stage: JobStage; label: string }[] = [
  { stage: "collecting", label: "Finding recent LinkedIn posts and removing job ads" },
  { stage: "scoring", label: "Scoring each post for a real problem" },
  { stage: "drafting", label: "Writing your draft notes" },
];

export default function SearchProgress({ stage = "collecting" }: { stage?: JobStage }) {
  const [seconds, setSeconds] = useState(0);

  useEffect(() => {
    const timer = setInterval(() => setSeconds((s) => s + 1), 1000);
    return () => clearInterval(timer);
  }, []);

  const current = steps.findIndex((s) => s.stage === stage);

  return (
    <div className="progress" role="status" aria-live="polite">
      <ul>
        {steps.map((s, i) => (
          <li key={s.stage} className={i < current ? "done" : i === current ? "active" : ""}>
            <span className="dot">{i < current ? "✓" : i === current ? "…" : ""}</span>
            {s.label}
          </li>
        ))}
      </ul>
      <p className="note">
        This can take 1 to 3 minutes. You can keep this tab open. {Math.floor(seconds / 60)}:{String(seconds % 60).padStart(2, "0")} so far.
      </p>
    </div>
  );
}
