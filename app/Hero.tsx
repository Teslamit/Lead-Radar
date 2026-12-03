import { signupsClosed } from "@/lib/launch";

const check = (
  <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    <path d="m5 12 5 5 9-10" />
  </svg>
);

// Illustrative only (made-up posts), so the picture never claims real results.
const blips = [
  { x: 68, y: 30, score: 9, text: "Chasing late invoices again..." },
  { x: 24, y: 62, score: 8, text: "Need someone for our SEO" },
  { x: 74, y: 74, score: 7, text: "Any good bookkeeper?" },
];

function Radar() {
  return (
    <div className="radar" aria-hidden="true">
      <div className="radar-ring r1" />
      <div className="radar-ring r2" />
      <div className="radar-ring r3" />
      <div className="radar-cross" />
      <div className="radar-sweep" />
      <div className="radar-center" />
      {blips.map((b, i) => (
        <div key={b.text} className={b.x > 50 ? "blip flip" : "blip"} style={{ left: `${b.x}%`, top: `${b.y}%`, animationDelay: `${i * 1.3}s` }}>
          <span className="blip-dot" style={{ animationDelay: `${i * 1.3}s` }} />
          <span className="blip-card" style={{ animationDelay: `${i * 1.3 + 0.2}s` }}>
            <b>{b.score}/10</b> {b.text}
          </span>
        </div>
      ))}
    </div>
  );
}

export default function Hero() {
  const closed = signupsClosed();
  return (
    <section className="hero" id="top">
      <div className="hero-glow" aria-hidden="true" />
      <div className="hero-copy">
        <span className="pill fade-up">
          <i /> Lead finder for LinkedIn and Reddit
        </span>
        <h1 className="fade-up d1">
          Find people who <span className="grad">already need</span> what you sell
        </h1>
        <p className="tagline fade-up d2">
          Lead Radar reads recent LinkedIn and Reddit posts, scores each one from 1 to 10 on how well it fits what you offer, and drafts a short note you
          send yourself.
        </p>
        <div className="hero-cta fade-up d3">
          <a className="button big" href="/signup">
            {closed ? "Get early access" : "Create free account"}
          </a>
          <a className="button secondary big" href="#how-it-works">
            See how it works
          </a>
        </div>
        <ul className="trust fade-up d4">
          {["Never sends messages", "No LinkedIn or Reddit login", "You press send"].map((t) => (
            <li key={t}>
              {check} {t}
            </li>
          ))}
        </ul>
        <p className="hero-note fade-up d4">
          Free account: example leads and 2 free samples a month, no card needed. Already have one? <a href="/login">Sign in</a>
        </p>
      </div>
      <div className="hero-visual fade-in">
        <Radar />
        <p className="illus-label">Illustration, not real posts</p>
      </div>
    </section>
  );
}
