export default function Nav() {
  return (
    <header className="nav">
      <div className="nav-inner">
        <a className="logo" href="/">
          <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" aria-hidden="true">
            <circle cx="12" cy="12" r="9" />
            <circle cx="12" cy="12" r="4.5" />
            <path d="M12 12 19 5" />
          </svg>
          Lead Radar
        </a>
        <nav className="nav-links" aria-label="Sections">
          <a href="/#how-it-works">How it works</a>
          <a href="/#try">Free sample</a>
          <a href="/#pricing">Pricing</a>
          <a href="/#faq">FAQ</a>
        </nav>
        <a className="button nav-cta" href="/#app">
          Find leads
        </a>
      </div>
    </header>
  );
}
