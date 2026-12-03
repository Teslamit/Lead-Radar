// Prices are in Indian rupees (Razorpay). `amount` is the same price in paise (₹1 = 100 paise),
// which is what Razorpay charges: edit `price` and `amount` together. A payment unlocks a paid plan
// for PAID_DAYS and does not renew by itself. A "month" limit resets each calendar month; "lifetime"
// never resets. `sampleTries` is how many free 1-lead samples the plan gets each month.
//
// The Free plan is a look around: example leads, free samples (2 leads a month at most) and
// fill from website. Everything else (full searches, saved leads, follow-up reminders,
// CSV download) needs a paid plan. The server checks this too (`isPaid`), not just the page.
export const PAID_DAYS = 30;

export const plans = [
  {
    id: "free", name: "Free", price: "₹0", per: "", amount: 0, searches: "Example leads + free samples", limit: 0, period: "lifetime", sampleTries: 2,
    features: ["Example leads with draft notes", "2 free samples a month (1 lead each)", "Fill from your website"],
  },
  {
    id: "starter", name: "Starter", price: "₹799", per: "/month", amount: 79900, searches: "50 searches a month", limit: 50, period: "month", sampleTries: 5,
    features: ["Top 10 leads per search", "Saved leads and reply tracking", "Follow-up reminders", "CSV download", "Fill from your website"],
  },
  {
    id: "pro", name: "Pro", price: "₹2,499", per: "/month", amount: 249900, searches: "250 searches a month", limit: 250, period: "month", sampleTries: 10,
    features: ["Everything in Starter", "5x the searches"],
  },
] as const;

export type Plan = (typeof plans)[number];

export const planById = (id: string): Plan => plans.find((p) => p.id === id) ?? plans[0];

export const isPaid = (planId: string) => planById(planId).id !== "free";

// The reply a paid-only route gives a Free account. The page shows it with an Upgrade button.
export const UPGRADE_ERROR = "This is part of the paid plans. Upgrade to Starter or Pro to unlock it.";
