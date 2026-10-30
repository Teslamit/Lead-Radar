import Faq from "./Faq";
import Footer from "./Footer";
import Hero from "./Hero";
import HowItWorks from "./HowItWorks";
import Nav from "./Nav";
import Pricing from "./Pricing";
import SearchForm from "./SearchForm";
import TrySample from "./TrySample";

export default function Home() {
  return (
    <>
      <Nav />
      <main>
        <Hero />
        <HowItWorks />
        <TrySample />
        <div id="app">
          <SearchForm />
        </div>
        <Pricing />
        <Faq />
      </main>
      <Footer />
    </>
  );
}
