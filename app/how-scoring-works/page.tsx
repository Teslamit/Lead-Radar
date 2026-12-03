import type { Metadata } from "next";
import LegalPage from "../LegalPage";

export const metadata: Metadata = {
  title: "How scoring works",
  description: "Where Lead Radar's posts come from, what a 1 to 10 score means, how it is decided, and what it gets wrong.",
  alternates: { canonical: "/how-scoring-works" },
};

export default function HowScoringWorks() {
  return (
    <LegalPage title="How scoring works" updated="3 December 2026">
      <p>
        Lead Radar finds recent public LinkedIn and Reddit posts, rates each one from 1 to 10, and drafts a short note you can use. This page
        says plainly how that works and where it can be wrong.
      </p>

      <h2>Where the posts come from</h2>
      <p>
        From public LinkedIn posts that match the keywords you enter and, if you name up to 3 Reddit communities, the newest public
        posts in those communities, fetched through a third-party service. Reddit posts are not filtered by your keywords: the AI
        decides which of them fit. We never ask for your LinkedIn or Reddit login and never act on either site for you. Every lead
        says where it came from and has an Open post button, so you can read the original.
      </p>

      <h2>What the score means</h2>
      <ul>
        <li><b>8 to 10:</b> the author writes, in their own words, about a problem they have right now that your product would solve.</li>
        <li><b>4 to 7:</b> close, or unclear who the author is or whether it is their own problem.</li>
        <li>
          <b>1 to 3:</b> not a lead. This covers stories about other people (including made-up ones), product reviews, tips and
          tutorials, content series, promotions, paid partnerships and company pitches, before-and-after stories about a problem that is already solved, job ads, news, and posts written to a hypothetical "you".
        </li>
      </ul>

      <h2>How it is decided</h2>
      <p>
        An AI model (Google's Gemini) reads each post together with what you sell and who it is for. It must see the author describing
        their own current problem, in the first person, before it gives a 7 or more, and for those it quotes the author's own words as
        evidence. The one-line reason under each name is the model's explanation. Someone explaining the solution is not treated as
        someone who has the problem, even when the topic matches exactly. On Reddit, a member asking the community for help with their
        own current situation counts; a post that only starts a discussion, shares a win or asks about others' experience does not.
      </p>

      <h2>How the draft notes are written</h2>
      <p>
        Each note comes from a fixed template that quotes the first sentence of the person's own post (and, for Reddit, names the
        community it was posted in) and repeats what you said your product does. It cannot invent facts about them. You read it, change it, and send it yourself. Lead Radar never sends anything.
      </p>

      <h2>Where it gets things wrong</h2>
      <ul>
        <li>Scores are an AI's judgement. They can be too high or too low, so read the post before you contact anyone.</li>
        <li>
          Strong matches are rare. Most LinkedIn posts on any topic are advice, stories and adverts, so a search can come back with few
          strong leads, or none. We would rather show you that than pad the list.
        </li>
        <li>Posts that talk about a problem in general, or address "you" about a hypothetical business, can still slip through.</li>
        <li>A search can take a few minutes. Short, specific keywords are a good start.</li>
        <li>
          The posts are written by other people. Follow LinkedIn's and Reddit's rules, each community's own rules (many ban selling in
          replies), and the laws about unsolicited messages where you and they live when you reach out.
        </li>
      </ul>

      <h2>What we never do</h2>
      <ul>
        <li>Send messages for you, or post anywhere.</li>
        <li>Ask for your LinkedIn or Reddit password or sign in as you.</li>
        <li>Keep a history of your searches. Finished results are deleted after 2 hours, unless you press Save on a lead.</li>
      </ul>

      <p>
        Questions or a wrong score to report? See the <a href="/contact">Contact</a> page, or read our <a href="/privacy">Privacy</a> and{" "}
        <a href="/terms">Terms</a>.
      </p>
    </LegalPage>
  );
}
