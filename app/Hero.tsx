import { signupsClosed } from "@/lib/launch";
import { FREE_SEARCHES } from "@/lib/plans";

const check = (
  <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    <path d="m5 12 5 5 9-10" />
  </svg>
);

export default function Hero() {
  return (
    <div className="hero" id="top">
      <span className="pill">
        <i /> Lead finder for LinkedIn
      </span>
      <h1>Lead Radar</h1>
      <p className="tagline">Find people who already need what you sell</p>
      <ul className="trust">
        {["Never sends messages", "No LinkedIn login", "You press send"].map((t) => (
          <li key={t}>
            {check} {t}
          </li>
        ))}
      </ul>
      <div className="hero-cta">
        <a className="button" href="#try">
          Try a free sample
        </a>
        <a className="button secondary" href="#app">
          {signupsClosed() ? "Get early access" : "Create free account"}
        </a>
      </div>
      <p className="hero-note">
        {FREE_SEARCHES} free searches, no card needed. <a href="#pricing">See pricing</a>
      </p>
    </div>
  );
}
