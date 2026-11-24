import { FREE_SEARCHES } from "@/lib/plans";

const faqs = [
  {
    q: "What does Lead Radar do?",
    a: "You tell it what you sell, who it's for and three keywords. It looks through recent LinkedIn posts, finds people who say they have a problem your product solves, rates each one from 1 to 10 with a short reason, and drafts a short note you can use.",
  },
  {
    q: "Does it send messages for me?",
    a: "No, never. Lead Radar only drafts notes. You read the note, change it if you like, and decide whether to send it yourself.",
  },
  {
    q: "Do I need to connect my LinkedIn account?",
    a: "No. Lead Radar never asks for your LinkedIn login and never does anything on LinkedIn for you.",
  },
  {
    q: "Is this allowed by LinkedIn?",
    a: "Lead Radar only reads public posts, through a third-party service, and never signs in to LinkedIn or acts on your account. LinkedIn's own terms limit automated collection of its content, and Lead Radar isn't affiliated with or endorsed by LinkedIn, so use the leads responsibly. Our Terms page has more.",
  },
  {
    q: "Where do the posts come from?",
    a: "From recent public LinkedIn posts that match your keywords, fetched through a third-party service. Each card has an Open post button so you can see the original.",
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
    a: "Many LinkedIn posts that mention your keywords are adverts or advice, not people with a problem. More specific keywords help. For example, try \"chasing late invoices\" instead of just \"invoices\".",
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
    q: "Can I try it without an account?",
    a: "Yes. The free sample on this page needs only your email. You can run up to 2 samples, and each one shows 1 lead. For the top 10 leads from each search, create a free account. Signed-in users get samples too, counted each month: 2 on Free, 5 on Starter and 10 on Pro.",
  },
  {
    q: "What do I get for free?",
    a: `${FREE_SEARCHES} searches in total. After that you can choose a paid plan, shown in the Pricing section on this page.`,
  },
  {
    q: "Will I get removed or blocked for reaching out?",
    a: "Lead Radar can't control that, because you send every message yourself. A good note is short, quotes the person's own post, and says plainly what you do. Don't send the same note to many people, and follow LinkedIn's rules and the laws about unsolicited messages where you live.",
  },
  {
    q: "What does \"Fill from my website\" do?",
    a: "You type your website address and Lead Radar reads that one public page. An AI then drafts the three boxes (what you do, who it's for, keywords) for you to check and edit. We don't save the address or the page, and we only read public pages.",
  },
  {
    q: "Can I save my results?",
    a: "Yes, two ways. Press Save on a lead to keep it in your Saved leads list, or use Download CSV to save the current results as a spreadsheet with the full post text, your score reasons and the draft notes.",
  },
  {
    q: "How do saved leads work?",
    a: "Sign in and press Save on any lead in your results. It appears in the Saved leads section, where you can set a status (new, contacted, replied, won or not a fit), file it in a list and add a private note. A small dashboard counts your leads by status. You set the statuses yourself: Lead Radar never contacts anyone. You can keep up to 200 saved leads, and remove one, remove all, or delete your account at any time.",
  },
  {
    q: "What do you store about me?",
    a: "Your email, your password in scrambled form (never the password itself), your plan and how many searches you've used. Your search words aren't saved, and finished results are deleted after 2 hours. Leads you press Save on are kept, with your list, status and notes, until you remove them or delete your account.",
  },
  {
    q: "How do I delete my account?",
    a: "Email us from the address you signed up with. You'll find it on the Contact page.",
  },
  {
    q: "I forgot my password. What do I do?",
    a: "On the sign-in form, choose \"Forgot password?\". You'll get a link that works once for one hour.",
  },
  {
    q: "Is payment safe?",
    a: "Payments are handled by Dodo Payments on its own checkout page. Lead Radar never sees your card details.",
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
