"use client";

import { useRef } from "react";

// The "Menu" button that replaces the section links and Sign in on phones (CSS shows it only under
// 720px). A plain <details>, so it opens without JavaScript; choosing a link closes it again.
export default function NavMenu() {
  const menu = useRef<HTMLDetailsElement>(null);
  const close = () => menu.current?.removeAttribute("open");
  return (
    <details className="nav-menu" ref={menu}>
      <summary aria-label="Menu">
        <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true">
          <path d="M4 7h16M4 12h16M4 17h16" />
        </svg>
      </summary>
      <nav className="nav-menu-list" aria-label="Menu" onClick={close}>
        <a href="/#how-it-works">How it works</a>
        <a href="/#try">Try it free</a>
        <a href="/#pricing">Pricing</a>
        <a href="/#faq">FAQ</a>
        <a href="/login" className="nav-menu-signin">
          Sign in
        </a>
      </nav>
    </details>
  );
}
