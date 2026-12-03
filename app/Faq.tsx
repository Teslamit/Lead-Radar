const faqs = [
  {
    q: "What does Lead Radar do?",
    a: "You tell it what you sell, who it's for, three keywords and, if you like, up to 3 Reddit communities. It looks through recent LinkedIn posts and the newest posts in those communities, finds people who say they have a problem your product solves, rates each one from 1 to 10 with a short reason, and drafts a short note you can use.",
  },
  {
    q: "Does it send messages for me?",
    a: "No, never. Lead Radar only drafts notes. You read the note, change it if you like, and decide whether to send it yourself.",
  },
  {
    q: "Do I need to connect my LinkedIn or Reddit account?",
    a: "No. Lead Radar never asks for your LinkedIn or Reddit login and never does anything on either site for you.",
  },
  {
    q: "Is this allowed by LinkedIn and Reddit?",
    a: "Lead Radar only reads public posts, through a third-party service, and never signs in to LinkedIn or Reddit or acts on your account. Both sites' terms limit automated collection of their content, and Lead Radar isn't affiliated with or endorsed by either, so use the leads responsibly. Many Reddit communities also ban selling in replies: read a community's rules before you write. Our Terms page has more.",
  },
  {
    q: "Where do the posts come from?",
    a: "From recent public LinkedIn posts that match your keywords and, if you name Reddit communities, the newest public posts in those communities, fetched through a third-party service. Each card says LinkedIn or Reddit and has an Open post button so you can see the original.",
  },
  {
    q: "How is this different from a keyword alert?",
    a: "A keyword alert sends every post that contains your word, including adverts, advice and job ads. Lead Radar reads each post and asks whether the author has the problem right now, so most of what an alert would send gets a low score and you see only the 10 best. It is still an AI's judgement, so read a post before you reach out.",
  },
  {
    q: "How is the 1 to 10 score decided?",
    a: "An AI reads each post and asks one question: is the author clearly describing a real, current problem that your product would solve? Job ads, promotions and general advice get low scores. The one-line reason under each name tells you why.",
  },
  {
    q: "Why do I only see 10 results?",
    a: "Each search looks at many more posts, scores them all, and shows you only the 10 best. The line above the results says how many were checked.",
  },
  {
    q: "Why are some of my scores low?",
    a: "Many LinkedIn posts that mention your keywords are adverts or advice, not people with a problem. Short keywords of 1 to 3 words that people in your market really write (like \"late payments\" or \"invoicing\") find the most posts; long phrases find fewer.",
  },
  {
    q: "Are the draft notes written by AI?",
    a: "No. Each note is built from a fixed template that quotes the person's own post and your description. It can't invent facts about them. You can edit it before you copy it.",
  },
  {
    q: "How long does a search take?",
    a: "Usually 1 to 3 minutes. The posts are fetched first, then each one is scored, and the page shows which step it is on. You can keep the tab open, and a refresh picks the search up again.",
  },
  {
    q: "Can I try it for free?",
    a: "Yes. Create a free account. You'll see example leads with their draft notes and can run 2 free samples a month, each showing 1 real lead. Full searches with your top 10 leads come with Starter and Pro (which also get 5 and 10 samples a month).",
  },
  {
    q: "What do I get for free?",
    a: "Example leads with their draft notes, 2 free samples a month (1 lead each) and Fill from my website. Full searches, saved leads, follow-up reminders and CSV download are part of the paid plans, shown in the Pricing section on this page.",
  },
  {
    q: "Will I get removed or blocked for reaching out?",
    a: "Lead Radar can't control that, because you send every message yourself. A good note is short, quotes the person's own post, and says plainly what you do. Don't send the same note to many people, and follow LinkedIn's and Reddit's rules (and each community's rules) and the laws about unsolicited messages where you live.",
  },
  {
    q: "What does \"Fill from my website\" do?",
    a: "You type your website address and Lead Radar reads that one public page. An AI then drafts the boxes (what you do, who it's for, keywords and up to 3 Reddit communities where your buyers ask for help) for you to check and edit. We don't save the address or the page, and we only read public pages.",
  },
  {
    q: "Can I save my results?",
    a: "On a paid plan, yes, two ways. Press Save on a lead to keep it in your Saved leads list, or use Download CSV to save the current results as a spreadsheet with the full post text, your score reasons and the draft notes.",
  },
  {
    q: "How do saved leads work?",
    a: "On a paid plan, press Save on any lead in your results. It appears in the Saved leads section, where you can set a status (new, contacted, replied, won or not a fit), file it in a list and add a private note. A small dashboard counts your leads by status. You set the statuses yourself: Lead Radar never contacts anyone. You can keep up to 200 saved leads, and remove one, remove all, or delete your account at any time.",
  },
  {
    q: "How do follow-up reminders work?",
    a: "On a paid plan, when you mark a saved lead as contacted, Lead Radar sets a reminder for 3 days later (you can pick 1, 3, 7 or 14 days, or none). When it's due, the lead appears under Follow up today in your dashboard with a short follow-up draft that quotes their post, and you get one email that day listing who to follow up with. You can turn the emails off in Account settings. Marking a reply, a win or not a fit stops the reminder. Lead Radar never sends anything to the lead.",
  },
  {
    q: "What do you store about me?",
    a: "Your email, your password in scrambled form (never the password itself), your plan and how many searches you've used. Your search words aren't saved, and finished results are deleted after 2 hours. Leads you press Save on are kept, with your list, status, notes and follow-up dates, until you remove them or delete your account.",
  },
  {
    q: "How do I delete my account?",
    a: "Sign in, open Account settings at the bottom of your dashboard, and choose Delete account. You'll type your password to confirm. If you have a paid plan, cancel it first so you aren't charged again.",
  },
  {
    q: "I forgot my password. What do I do?",
    a: "On the sign-in form, choose \"Forgot password?\". You'll get a link that works once for one hour.",
  },
  {
    q: "Is payment safe?",
    a: "Payments are handled by Razorpay in its own secure payment window. Lead Radar never sees your card or bank details.",
  },
];

// Lets search engines show these questions directly in results.
const faqJsonLd = JSON.stringify({
  "@context": "https://schema.org",
  "@type": "FAQPage",
  mainEntity: faqs.map((f) => ({
    "@type": "Question",
    name: f.q,
    acceptedAnswer: { "@type": "Answer", text: f.a },
  })),
}).replace(/</g, "\\u003c");

export default function Faq() {
  return (
    <section id="faq">
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: faqJsonLd }} />
      <h2 className="section-title">Frequently asked questions</h2>
      <div className="faq">
        {faqs.map((f) => (
          <details key={f.q}>
            <summary>{f.q}</summary>
            <p>{f.a}</p>
          </details>
        ))}
      </div>
    </section>
  );
}
