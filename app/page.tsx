import { signupsClosed } from "@/lib/launch";
import Faq from "./Faq";
import Footer from "./Footer";
import Hero from "./Hero";
import HowItWorks from "./HowItWorks";
import Nav from "./Nav";
import Pricing from "./Pricing";
import Reveal from "./Reveal";
import Trust from "./Trust";
import UseCases from "./UseCases";

export const metadata = { alternates: { canonical: "/" } };

// Tells search engines what this site is. Made when the site is built, so set APP_URL before building.
const siteUrl = process.env.APP_URL || "http://localhost:3000";
const siteJsonLd = JSON.stringify([
  { "@context": "https://schema.org", "@type": "Organization", name: "Lead Radar", url: siteUrl },
  { "@context": "https://schema.org", "@type": "WebSite", name: "Lead Radar", url: siteUrl },
]);

// The landing page for visitors. Searching happens on /dashboard after signing in.
export default function Home() {
  const closed = signupsClosed();
  return (
    <>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: siteJsonLd }} />
      <Reveal />
      <Nav />
      <main id="main">
        <Hero />
        <div className="reveal">
          <HowItWorks />
        </div>
        <div className="reveal">
          <Trust />
        </div>
        <section className="try-teaser reveal" id="try">
          <div>
            <h2 className="section-title">Try it free</h2>
            <p className="note">
              Create a free account. You'll see example leads with their drafts, and run 2 free samples a month with your own product.
            </p>
          </div>
          <ol className="teaser-steps">
            <li>
              <b>Create your account</b> with your email and a password.
            </li>
            <li>
              <b>Run your first free sample</b> with your own product.
            </li>
          </ol>
          <a className="button big" href="/signup">
            {closed ? "Get early access" : "Create free account"}
          </a>
        </section>
        <div className="reveal">
          <UseCases />
        </div>
        <div className="reveal">
          <Pricing />
        </div>
        <div className="reveal">
          <Faq />
        </div>
        <section className="cta-band reveal">
          <h2>Your next client may have posted today</h2>
          <p>
            {closed
              ? "Sign-ups open soon. Leave your email and we'll tell you first."
              : "Create a free account to see example leads and run free samples. No card needed."}
          </p>
          <div className="hero-cta">
            <a className="button big" href="/signup">
              {closed ? "Get early access" : "Create free account"}
            </a>
            <a className="button secondary big" href="/login">
              Sign in
            </a>
          </div>
        </section>
      </main>
      <Footer />
    </>
  );
}
