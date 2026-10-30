# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Project

Lead Radar finds recent LinkedIn posts from people who have a problem the user's product solves, and drafts a short note for each one. See `SPEC.md` for the product spec.

Stack: Next.js (App Router) + TypeScript, plain CSS, no database.

## Commands

```bash
npm install
npm run dev      # http://localhost:3000
npm run build    # also typechecks
```

There are no tests or linter yet.

## Context files

Read `company.md` and `icp.md` before writing copy, pricing or features. Anything marked `[todo]` is unanswered: ask, don't guess.

## Architecture

- `app/SearchForm.tsx` is the only client component. It posts the three boxes to `/api/search`, shows the result cards, and builds the CSV in the browser.
- `app/api/search/route.ts` validates input, then calls `findLeads` → `scoreLead` → `draftNote` and returns leads sorted by fit score.
- `findLeads()` in `lib/findLeads.ts` fetches LinkedIn posts from Apify: `yugenox/linkedin-post-search` is the main source (better leads, slow: often 1 to 4 minutes, headlines usually missing) and `data_pool/linkedin-post-scraper` is the fallback (about 20 s, mostly advice and ads). `LEAD_SOURCE=data_pool` forces the fast one. With no `APIFY_TOKEN` it returns the 5 fake leads in `lib/fakeLeads.ts` and the UI says they are samples.
- `lib/draftNote.ts` is a fixed template that quotes only the post and the user's own words. It must not state facts about the author that aren't in the post.
- Accounts: email + password (`lib/auth.ts`, scrypt, session cookie) stored in a local SQLite file `data/lead-radar.db` via Node's built-in `node:sqlite` (`lib/db.ts`, git-ignored; needs a host with a persistent disk). `/api/search` requires sign-in and takes one search from the user's allowance (`lib/usage.ts`; limits per plan in `lib/plans.ts`, which `app/Pricing.tsx` also shows).
- Sign-in throttle (`lib/loginLimit.ts`): failed logins are recorded for 15 minutes; 5 from one IP for one email, 20 from one IP, or 20 against one email returns 429. The IP comes from `x-forwarded-for`, so behind a proxy make sure it sets that header.
- Password reset: `/api/auth/forgot` stores a hashed one-hour, single-use token and emails the link (`lib/email.ts`, Resend; with no `RESEND_API_KEY` in dev it prints the link in the server log). `/api/auth/reset` sets the new password and signs the account out everywhere. The link is built from `APP_URL`, never from request headers.
- Payments: `/api/checkout` creates a Dodo Payments checkout for the signed-in user (user id in `metadata`). A plan is only granted by `/api/webhooks/dodo`, which verifies the Standard Webhooks signature on the raw body, de-duplicates by `webhook-id`, and ignores out-of-order events. Never grant access from the checkout return URL.
- Free sample (`app/TrySample.tsx`, `/api/sample`): no account, but it saves the visitor's email in `sample_signups`. Each email gets 2 tries and each try returns ONE lead, with an upgrade message. It runs the real search (`lib/runSearch.ts`, shared with `/api/search`), so it costs money: per-IP cap of 5 a day and an overall daily cap (`SAMPLE_DAILY_CAP`, default 100). IP records are deleted after 24 hours; keep the Privacy page in step. Emails are not verified yet.
- Gemini models (tested 2026-10 on 20 real posts): default `gemini-3.5-flash-lite`, fallback `gemini-flash-lite-latest`, override with `GEMINI_MODEL`. `gemini-3.1-flash-lite` was the least accurate (rated company pitches and unrelated stories as leads); `gemini-3.5-flash` and `3.6-flash` were over quota (429) on our key; `3.7-flash`, `3.8-flash` and `gemini-flash-latest` timed out or were busy. Try one with `/api/dev/score-check?model=NAME`. Models get retired, so re-check now and then.
- Before launch: `npm test` (62+ checks on a throwaway copy of the app with fake leads; costs nothing), `npm run backup` (daily, copy off the machine), set `APP_URL` BEFORE `next build` (share image and page tags are built then), set `x-forwarded-for` at the proxy (address limits depend on it). Finished search results are deleted after 2 hours (`KEEP` in `lib/jobs.ts`); the Privacy page and FAQ say so, so change them together. Email confirmation (`lib/verification.ts`) turns on by itself once `RESEND_API_KEY` is set.
- Scoring check: `/api/dev/score-check` (development only) runs Gemini's scoring on the answer key in `lib/scoreFixtures.ts`. Re-run it after any change to the scoring prompt or the data source. The key's posts are invented and written to match failures seen on real data; passing it is necessary, not sufficient, so also read a real search's top leads.
- Sample quality, tested 2026-10: the Apify post search matches words, not meaning, so even "help request" phrasing mostly returns advice and ads (about 2 real problem posts in 24). Having Gemini write extra phrases did not raise the best score and added 10-20 s, so it was removed. The sample therefore shows a clearly labelled invented illustration of a strong match, plus an honest hint when the real best lead scores under 5. A better data source is the real fix.
- Samples for signed-in users: `/api/sample` also works when signed in, with no email, using a monthly allowance by plan (`sampleTries` in `lib/plans.ts`: Free 2, Starter 5, Pro 10; stored in `usage` under a `sample:YYYY-MM` key via `lib/usage.ts`). The per-IP and daily caps still apply to everyone.
- Background searches (`lib/jobs.ts`, `/api/jobs/[id]`, `app/pollJob.ts`): `/api/search` and `/api/sample` reserve the allowance, start a job in `search_jobs` and return `{ jobId }` at once (202). The job runs in the server process (needs a long-running server, like the SQLite file), records its real stage (collecting, scoring, drafting) and the page polls every 3 s. A failed or lost (10 min) job gives the search or sample back, using the refund info stored on the job row. `app/SearchProgress.tsx` shows the stage; a refresh resumes via localStorage.
- Site basics: page metadata and share tags are in `app/layout.tsx`; the share image is `app/opengraph-image.tsx`; `robots.ts` and `sitemap.ts` read `APP_URL`; the FAQ also emits FAQPage JSON-LD. `/privacy`, `/terms` and `/contact` use `app/LegalPage.tsx`; the contact address comes from `CONTACT_EMAIL`. The privacy page lists every outside service that receives data (Apify, Gemini, Dodo, Resend), so update it when a new one is added.
- Anything that needs a secret runs only in `lib/` or `app/api/`, never in a `"use client"` file. Keys go in git-ignored `.env.local`; `.env.example` lists the names.

## Rules

- Keep code simple.
- Never put API keys in code. Read them from environment variables.
- Never send messages. Only draft them for the user to review and send themselves.
