import type { Metadata } from "next";
import LegalPage from "../LegalPage";

export const metadata: Metadata = {
  title: "Terms",
  description: "The terms for using Lead Radar: what it is, your account, how you use the leads, and plans and payment.",
  alternates: { canonical: "/terms" },
};

export default function Terms() {
  return (
    <LegalPage title="Terms" updated="30 October 2026">
      <p>By creating an account or using Lead Radar, you agree to these terms.</p>

      <h2>What Lead Radar is</h2>
      <p>Lead Radar finds recent public LinkedIn and Reddit posts, rates how likely each author is to have a problem you solve, and drafts a short note. It never sends messages. You decide whether to use a note, and you send it yourself.</p>

      <h2>Your account</h2>
      <p>Keep your password private. You're responsible for what happens under your account. Don't try to get around search limits or sign-in protections.</p>

      <h2>How you use the leads and notes</h2>
      <ul>
        <li>You're responsible for how you contact people, including following LinkedIn's and Reddit's rules (and each community's own rules) and the laws about unsolicited messages where you and they live.</li>
        <li>Be honest in your notes. Don't pretend to know things about someone that you don't.</li>
        <li>Lead Radar is an independent tool. It isn't affiliated with, or endorsed by, LinkedIn or Reddit.</li>
      </ul>

      <h2>No promises about results</h2>
      <p>Posts come from a third-party service, and ratings are made by an AI, so they can be wrong or incomplete. We don't promise that you'll find any leads or win any customers.</p>

      <h2>Plans and payment</h2>
      <p>The plans, prices and search limits are the ones shown in the Pricing section on the home page. They can change. Payments are handled by Razorpay. A paid plan starts once Razorpay confirms your payment and lasts 30 days. It does not renew by itself: to keep it, pay again.</p>

      <h2>Availability</h2>
      <p>The service is provided as it is. It may be slow, change or be unavailable at times, and we may update these terms. We'll change the date at the top when we do.</p>

      <h2>Questions</h2>
      <p>See the <a href="/contact">Contact</a> page.</p>
    </LegalPage>
  );
}
