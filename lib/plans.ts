export const FREE_SEARCHES = 5;

// Placeholder prices and limits: edit these. A "month" limit resets each
// calendar month; "lifetime" never resets. `productEnv` names the env var
// holding the Dodo product ID for that plan. `sampleTries` is how many free 1-lead
// samples the plan gets each month.
export const plans = [
  { id: "free", name: "Free", price: "$0", per: "", searches: `${FREE_SEARCHES} searches`, limit: FREE_SEARCHES, period: "lifetime", sampleTries: 2, productEnv: null },
  { id: "starter", name: "Starter", price: "$9", per: "/month", searches: "50 searches a month", limit: 50, period: "month", sampleTries: 5, productEnv: "DODO_PRODUCT_STARTER" },
  { id: "pro", name: "Pro", price: "$29", per: "/month", searches: "250 searches a month", limit: 250, period: "month", sampleTries: 10, productEnv: "DODO_PRODUCT_PRO" },
] as const;

export type Plan = (typeof plans)[number];

export const planById = (id: string): Plan => plans.find((p) => p.id === id) ?? plans[0];
