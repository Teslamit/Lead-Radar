import type { Lead, SearchInput } from "./types";

// A small answer key for the Gemini scoring. These posts are INVENTED (not real people) and
// written to be clear cases. Run /api/dev/score-check after changing the scoring prompt or the
// data source: if cases flip, the change made scoring worse. "high" should score 7 or more,
// "low" should score 3 or less.
export const fixtureInput: SearchInput = {
  product: "I automate invoicing for freelancers",
  audience: "Freelance designers and consultants",
  keywords: ["invoicing", "late payments", "freelancer"],
};

const post = (name: string, text: string): Lead => ({ name, headline: "", post: text, url: `https://example.com/fixture/${encodeURIComponent(name)}`, postedAt: "2026-10-01" });

export const fixtures: { lead: Lead; expect: "high" | "low"; why: string }[] = [
  { expect: "high", why: "own problem, asks for help", lead: post("A1", "Three clients are 60+ days late on invoices and I'm a one-person design studio. How do you all chase payments without burning the relationship? I'm losing hours every week on this.") },
  { expect: "high", why: "own problem, frustrated", lead: post("A2", "Freelancers: I spend my Sunday evenings building invoices in a spreadsheet and then forgetting to send half of them. There has to be a better way. What do you use?") },
  { expect: "high", why: "own problem, asks for tools", lead: post("A3", "Solo consultant here. A client just told me my invoice 'got lost' for the third time. Looking for a simple tool that sends reminders so I stop being the collections department.") },
  { expect: "high", why: "own problem, cash flow", lead: post("A4", "Honest question for other independent contractors: how do you handle clients who pay 90 days late? My cash flow is wrecked this quarter and I can't keep absorbing it.") },
  { expect: "low", why: "advice from someone else", lead: post("B1", "5 tips to get paid faster as a freelancer: 1. Invoice the same day. 2. Take a deposit. 3. Set clear terms. 4. Add late fees. 5. Follow up politely. Save this post!") },
  { expect: "low", why: "advert", lead: post("B2", "Tired of chasing invoices? Our all-in-one billing platform sends reminders automatically. Book a free demo today and get 20% off your first year!") },
  { expect: "low", why: "success story", lead: post("B3", "I went freelance 2 years ago and now every client pays within 7 days. Here is the exact system I use and why it works so well for me.") },
  { expect: "low", why: "job ad", lead: post("B4", "We're hiring a billing and invoicing specialist to join our accounts team in Manchester. Apply now with your CV.") },
  { expect: "low", why: "news", lead: post("B5", "New regulations on late payment interest for small businesses take effect next month. Here is a summary of what changes for suppliers.") },
  { expect: "low", why: "made-up composite story about someone else", lead: post("C1", "She had 80 clients and was closer to quitting than the day she started. A founder ran a bookkeeping service for market traders and priced it far too low. Here is what changed when she raised her prices. (Composite story, not one real founder.)") },
  { expect: "low", why: "product testimonial", lead: post("C2", "Local appreciation post for a South African accounting app. I'm not sure why I tried it at first. The big names are well refined and I have no real issues with them, but this one is cheaper and has everything I need for invoicing.") },
  { expect: "low", why: "speaks up for others, not affected", lead: post("C3", "SUBCONTRACTOR PAYMENT ISSUES!! Subcontractors are the lifeline of construction, yet many wait 90 days to be paid. It is time our industry fixed this. Who agrees?") },
  { expect: "low", why: "general educational post", lead: post("C4", "Your business can be making sales and still be running out of cash. One of the biggest mistakes small business owners make is assuming profit means healthy cash flow. Here is how to tell the difference.") },
  { expect: "low", why: "content series", lead: post("C5", "Freelancer Playbook #10: your price is a filter, not a negotiation. Early in my career I treated every price conversation like a negotiation I had to win by discounting. Here's what I do now.") },
  { expect: "low", why: "hypothetical 'you' story (teaching)", lead: post("D1", "Your profit is not your cash. It is Friday afternoon and you are about to run payroll, but sixty thousand dollars is sitting in invoices that are thirty days overdue because nobody had time to chase them. Here are three habits that fix this.") },
  { expect: "low", why: "company pitch with a personal hook", lead: post("D2", "Are your freelancers getting the experience they deserve? Slow onboarding, delayed payments and endless admin. Having been a freelancer myself, it is why I joined our company: we built a better way to manage freelance teams.") },
  { expect: "low", why: "unrelated personal story", lead: post("D3", "When we moved into our new office we never received a single electricity bill. One day the lights went off. We paid whatever they said and power came back, but this month the bills never reached us again.") },
  { expect: "low", why: "paid partnership with a personal hook", lead: post("E1", "I love the result of invoicing (LOL), but not the process of making them! I partnered with a payments company to test their new AI assistant, and it created and sent my invoices in minutes. Link in comments.") },
  { expect: "low", why: "before-and-after story (problem already solved)", lead: post("E2", "I used to dread the end of every month, and it had nothing to do with the work. It was the invoices. Hours of copying numbers and chasing clients. Then I switched my process and now it takes ten minutes. Here is exactly what I changed.") },
  { expect: "low", why: "tutorial", lead: post("B6", "How to build an invoice template in Google Sheets, step by step. Part 3 of my freelance finance series. Link in comments.") },
];
