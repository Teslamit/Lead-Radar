// Prices are in Indian rupees (Razorpay) and must match the Razorpay plans. Edit them together. A "month" limit resets each
// calendar month; "lifetime" never resets. `planEnv` names the env var
// holding the Razorpay plan ID (plan_...) for that plan. `sampleTries` is how many free 1-lead
// samples the plan gets each month.
//
// The Free plan is a look around: example leads, free samples (2 leads a month at most) and
// fill from website. Everything else (full searches, saved leads, follow-up reminders,
// CSV download) needs a paid plan. The server checks this too (`isPaid`), not just the page.
export const plans = [
  {
    id: "free", name: "Free", price: "₹0", per: "", searches: "Example leads + free samples", limit: 0, period: "lifetime", sampleTries: 2, planEnv: null,
    features: ["Example leads with draft notes", "2 free samples a month (1 lead each)", "Fill from your website"],
  },
  {
    id: "starter", name: "Starter", price: "₹799", per: "/month", searches: "50 searches a month", limit: 50, period: "month", sampleTries: 5, planEnv: "RAZORPAY_PLAN_STARTER",
    features: ["Top 10 leads per search", "Saved leads and reply tracking", "Follow-up reminders", "CSV download", "Fill from your website"],
  },
  {
    id: "pro", name: "Pro", price: "₹2,499", per: "/month", searches: "250 searches a month", limit: 250, period: "month", sampleTries: 10, planEnv: "RAZORPAY_PLAN_PRO",
    features: ["Everything in Starter", "5x the searches"],
  },
] as const;

export type Plan = (typeof plans)[number];

export const planById = (id: string): Plan => plans.find((p) => p.id === id) ?? plans[0];

export const isPaid = (planId: string) => planById(planId).id !== "free";

// The reply a paid-only route gives a Free account. The page shows it with an Upgrade button.
export const UPGRADE_ERROR = "This is part of the paid plans. Upgrade to Starter or Pro to unlock it.";
