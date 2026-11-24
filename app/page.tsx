import Faq from "./Faq";
import Footer from "./Footer";
import Hero from "./Hero";
import HowItWorks from "./HowItWorks";
import Nav from "./Nav";
import Pricing from "./Pricing";
import SavedLeads from "./SavedLeads";
import SearchForm from "./SearchForm";
import Trust from "./Trust";
import TrySample from "./TrySample";
import UseCases from "./UseCases";

export const metadata = { alternates: { canonical: "/" } };

// Tells search engines what this site is. Made when the site is built, so set APP_URL before building.
const siteUrl = process.env.APP_URL || "http://localhost:3000";
const siteJsonLd = JSON.stringify([
  { "@context": "https://schema.org", "@type": "Organization", name: "Lead Radar", url: siteUrl },
  { "@context": "https://schema.org", "@type": "WebSite", name: "Lead Radar", url: siteUrl },
]);

export default function Home() {
  return (
    <>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: siteJsonLd }} />
      <Nav />
      <main id="main">
        <Hero />
        <HowItWorks />
        <Trust />
        <TrySample />
        <div id="app">
          <SearchForm />
        </div>
        <SavedLeads />
        <UseCases />
        <Pricing />
        <Faq />
      </main>
      <Footer />
    </>
  );
}
