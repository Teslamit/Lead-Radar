"use client";

// Shown if something breaks while a page is being drawn, instead of a blank screen.
export default function Error({ reset }: { error: Error; reset: () => void }) {
  return (
    <main id="main" className="legal">
      <h1>Something went wrong</h1>
      <p>Sorry, that didn't work. Please try again. If it keeps happening, tell us on the Contact page.</p>
      <p>
        <button type="button" onClick={reset}>
          Try again
        </button>{" "}
        <a className="button secondary" href="/">
          Back to Lead Radar
        </a>
      </p>
    </main>
  );
}
