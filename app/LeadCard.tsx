"use client";

import { useState } from "react";
import { sourceOf, type LeadSource, type LeadWithDraft } from "@/lib/types";
import { copyText, ScoreBadge } from "./ui";

// "LinkedIn" or "Reddit", in front of the headline, so mixed results are easy to tell apart.
export function SourceTag({ url, source }: { url: string; source?: LeadSource }) {
  const s = sourceOf({ url, source });
  return <span className={`source-tag ${s}`}>{s === "reddit" ? "Reddit" : "LinkedIn"}</span>;
}

// One result: who wrote it, the score and why, the post, an editable draft and the actions.
// Used by the dashboard search and the free sample. `index` staggers the entrance animation.
export default function LeadCard({
  lead,
  draft,
  onDraft,
  index = 0,
  saved,
  onSave,
}: {
  lead: LeadWithDraft;
  draft: string;
  onDraft: (text: string) => void;
  index?: number;
  saved?: boolean;
  onSave?: () => void;
}) {
  const [open, setOpen] = useState(false);
  const long = lead.post.length > 240 || lead.post.split("\n").length > 4;
  const initials = lead.name
    .split(/\s+/)
    .slice(0, 2)
    .map((w) => w[0]?.toUpperCase() ?? "")
    .join("");

  return (
    <article className="card lead-card" style={{ animationDelay: `${Math.min(index, 8) * 70}ms` }}>
      <div className="card-top">
        <div className="who">
          <span className="avatar" aria-hidden="true">
            {initials || "?"}
          </span>
          <div>
            <h2>{lead.name}</h2>
            <p className="headline">
              <SourceTag url={lead.url} source={lead.source} />
              {lead.headline || (lead.postedAt ? `Posted ${lead.postedAt}` : "")}
            </p>
          </div>
        </div>
        <ScoreBadge score={lead.score} />
      </div>
      {lead.reason && <p className="reason">{lead.reason}</p>}
      <p className={open ? "snippet" : "snippet clamped"}>“{lead.post}”</p>
      {long && (
        <button type="button" className="link" onClick={() => setOpen((v) => !v)}>
          {open ? "Show less" : "Show more"}
        </button>
      )}
      <label className="draft-label">
        Your draft note <span className="note">(edit it, then copy)</span>
        <textarea className="draft" value={draft} onChange={(e) => onDraft(e.target.value)} aria-label={`Draft note for ${lead.name}`} />
      </label>
      <div className="actions">
        <button type="button" onClick={() => copyText(draft)}>
          Copy draft
        </button>
        <a className="button secondary" href={lead.url} target="_blank" rel="noopener noreferrer">
          Open post ↗
        </a>
        {lead.profileUrl && (
          <a className="button secondary" href={lead.profileUrl} target="_blank" rel="noopener noreferrer">
            View profile ↗
          </a>
        )}
        {onSave && (
          <button type="button" className={saved ? "secondary is-saved" : "secondary"} disabled={saved} onClick={onSave}>
            {saved ? "Saved ✓" : "Save lead"}
          </button>
        )}
      </div>
    </article>
  );
}
