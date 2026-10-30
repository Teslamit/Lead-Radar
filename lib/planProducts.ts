import { plans } from "./plans";

// Server only: maps a Dodo product ID (from env) back to one of our plans.
export function planByProductId(productId: string) {
  return plans.find((p) => p.productEnv && process.env[p.productEnv] && process.env[p.productEnv] === productId);
}
