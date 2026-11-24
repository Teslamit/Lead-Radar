import Footer from "./Footer";
import Nav from "./Nav";

// Shown for any address that doesn't exist.
export default function NotFound() {
  return (
    <>
      <Nav />
      <main id="main" className="legal">
        <h1>Page not found</h1>
        <p>That page doesn't exist, or it has moved.</p>
        <p>
          <a className="button" href="/">
            Back to Lead Radar
          </a>
        </p>
      </main>
      <Footer />
    </>
  );
}
