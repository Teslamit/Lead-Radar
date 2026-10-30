export type SearchInput = {
  product: string;
  audience: string;
  keywords: string[];
};

export type Lead = {
  name: string;
  headline: string;
  post: string;
  url: string;
  postedAt: string;
};

export type LeadWithDraft = Lead & {
  score: number; // 1 to 10
  reason?: string; // one line from Gemini, when analysis ran
  draft: string;
};
