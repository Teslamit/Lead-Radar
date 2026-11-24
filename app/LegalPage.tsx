import Footer from "./Footer";
import Nav from "./Nav";

// Shared frame for the Privacy, Terms and Contact pages.
export default function LegalPage({ title, updated, children }: { title: string; updated?: string; children: React.ReactNode }) {
  return (
    <>
      <Nav />
      <main id="main" className="legal">
        <h1>{title}</h1>
        {updated && <p className="note">Last updated: {updated}</p>}
        {children}
      </main>
      <Footer />
    </>
  );
}
