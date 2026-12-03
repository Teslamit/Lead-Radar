import type { Metadata } from "next";
import LegalPage from "../LegalPage";

export const metadata: Metadata = {
  title: "Privacy",
  description: "What Lead Radar keeps about you, what it does not keep, and who else handles your information.",
  alternates: { canonical: "/privacy" },
};

export default function Privacy() {
  return (
    <LegalPage title="Privacy" updated="4 December 2026">
      <p>This page explains, in plain words, what Lead Radar keeps about you and who else touches your information.</p>

      <h2>What we keep</h2>
      <ul>
        <li>Your <b>email address</b> and your <b>password in scrambled form</b>. We can't read your password.</li>
        <li>Your <b>plan</b>, the date a paid plan ends, and <b>how many searches you've used</b>.</li>
        <li>For each <b>payment</b>: Razorpay's order and payment ids, the plan, the amount and the date. Not your card or bank details.</li>
        <li>A <b>sign-in cookie</b> that keeps you signed in for up to 30 days.</li>
        <li>After a <b>failed sign-in</b>, the email that was tried and the IP address, for 15 minutes. This slows down password guessing.</li>
        <li>When you run a <b>free sample</b>: how many samples you've used this month, and your IP address for up to 24 hours (to stop one person running up the cost).</li>
        <li>For <b>follow-up reminders</b> (paid plans): the date a saved lead is due a follow-up, when we last emailed you about it, and whether you want reminder emails.</li>
        <li>If you use <b>Fill from my website</b>: your IP address for up to 24 hours (to limit how often it is used). The website address you type is not saved.</li>
        <li>The <b>leads you choose to save</b> (the Save button): the person's name, headline, public post text and link, link to their public LinkedIn or Reddit profile, the score reason and draft note, plus your own list, status and private note. They stay until you remove them, delete them all, or delete your account. Nothing is saved unless you press Save.</li>
        <li>If you join the <b>waitlist</b>: your email address and the date. We keep it only to tell you when Lead Radar opens, until you ask us to remove it.</li>
        <li>When you ask to reset your password, a <b>scrambled one-time code</b>, kept for one hour.</li>
      </ul>

      <h2>What we don't keep</h2>
      <p>Your product description, audience, keywords and Reddit communities are used to run your search and are not saved on their own. The finished results (the leads and the draft notes, which can repeat your product description) are kept for up to 2 hours so a page refresh doesn't lose them, and are then deleted. We never keep a history of your searches. The one exception is a lead you press Save on: see the list above.</p>

      <h2>Who else handles your information</h2>
      <ul>
        <li><b>Apify</b> receives your keywords and the Reddit community names you enter, so it can fetch public LinkedIn and Reddit posts.</li>
        <li><b>Google (Gemini)</b> receives your product description, your audience and the text of the posts, so it can rate each post. If you use Fill from my website, it also receives the text of the public page you named, so it can draft the boxes.</li>
        <li><b>Razorpay</b> handles payment. It receives your email and your payment details. Lead Radar never sees your card or bank details.</li>
        <li><b>Resend</b> sends account emails (such as password resets) and follow-up reminder emails. A reminder email names the saved leads that are due, so those names pass through Resend.</li>
        <li><b>Vercel</b> hosts the website and runs it, so your requests pass through its servers.</li>
        <li><b>Turso</b> hosts our database: everything listed above that we keep is stored there.</li>
      </ul>
      <p>The leads you see come from public posts written by other people. Lead Radar shows them to you and keeps them only for the 2-hour result window above, unless you save them. If you wrote a post that someone saved and you want it removed, use the <a href="/contact">Contact</a> page and we will delete it.</p>

      <h2>Cookies</h2>
      <p>We use one cookie, the sign-in cookie, because the site can't work without it. We don't use advertising or tracking cookies.</p>

      <h2>Your choices</h2>
      <p>You can ask us to delete your account and everything we keep about it. Use the address on the <a href="/contact">Contact</a> page.</p>

      <h2>Changes</h2>
      <p>If this changes, we'll update the date at the top of this page.</p>
    </LegalPage>
  );
}
