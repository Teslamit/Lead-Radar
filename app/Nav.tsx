import { signupsClosed } from "@/lib/launch";
import NavMenu from "./NavMenu";
import SignOutButton from "./SignOutButton";

export function Logo() {
  return (
    <a className="logo" href="/">
      <span className="logo-mark" aria-hidden="true">
        <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round">
          <circle cx="12" cy="12" r="9" />
          <circle cx="12" cy="12" r="4.5" />
          <path d="M12 12 19 5" />
        </svg>
      </span>
      Lead Radar
    </a>
  );
}

// Top bar. Visitors see the page sections plus Sign in / Create account (on phones the sections and
// Sign in move into a Menu button); on the dashboard
// (email given) it shows who is signed in and a Sign out button instead.
export default function Nav({ email }: { email?: string }) {
  return (
    <header className="nav">
      <div className="nav-inner">
        <Logo />
        {email ? (
          <div className="nav-actions">
            <span className="nav-email">{email}</span>
            <SignOutButton />
          </div>
        ) : (
          <>
            <nav className="nav-links" aria-label="Sections">
              <a href="/#how-it-works">How it works</a>
              <a href="/#try">Try it free</a>
              <a href="/#pricing">Pricing</a>
              <a href="/#faq">FAQ</a>
            </nav>
            <div className="nav-actions">
              <a className="nav-signin" href="/login">
                Sign in
              </a>
              <a className="button nav-cta" href="/signup">
                {signupsClosed() ? "Get early access" : "Create account"}
              </a>
              <NavMenu />
            </div>
          </>
        )}
      </div>
    </header>
  );
}
