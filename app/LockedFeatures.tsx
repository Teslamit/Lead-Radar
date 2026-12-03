// What a paid plan unlocks, shown to Free accounts on the dashboard. Each card points at the plans.
const lock = (
  <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    <rect x="4" y="11" width="16" height="10" rx="2" />
    <path d="M8 11V7a4 4 0 0 1 8 0v4" />
  </svg>
);

const features = [
  { title: "Full searches", text: "Up to about 50 recent posts checked per search, with your top 10 leads and a draft note for each." },
  { title: "Saved leads", text: "Keep the leads you'll contact, with a status, lists and private notes, and see your reply rate." },
  { title: "Follow-up reminders", text: "Mark a lead as contacted and get a nudge, with a follow-up draft, if they haven't replied." },
  { title: "CSV download", text: "Take your leads and drafts to a spreadsheet or your CRM." },
  { title: "Fill from your website", text: "Type your site and we draft the three boxes for you." },
];

export default function LockedFeatures({ keptSaved = 0 }: { keptSaved?: number }) {
  return (
    <section id="unlock">
      <h2 className="section-title">Unlock the full Lead Radar</h2>
      <p className="note">These are part of the Starter and Pro plans.</p>
      {keptSaved > 0 && (
        <p className="hint picked-note">
          Your {keptSaved} saved {keptSaved === 1 ? "lead is" : "leads are"} kept. Upgrade again to see {keptSaved === 1 ? "it" : "them"}.
        </p>
      )}
      <div className="locked-grid">
        {features.map((f, i) => (
          <a className="locked" href="#pricing" key={f.title} style={{ animationDelay: `${i * 60}ms` }}>
            <span className="lock-icon">{lock}</span>
            <h3>{f.title}</h3>
            <p>{f.text}</p>
            <span className="locked-cta">Upgrade to unlock →</span>
          </a>
        ))}
      </div>
    </section>
  );
}
