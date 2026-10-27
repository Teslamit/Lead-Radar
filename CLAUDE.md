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

## Architecture

- `app/SearchForm.tsx` is the only client component. It posts the three boxes to `/api/search`, shows the result cards, and builds the CSV in the browser.
- `app/api/search/route.ts` validates input, then calls `findLeads` → `scoreLead` → `draftNote` and returns leads sorted by fit score.
- **v1 uses 5 fake leads** (`lib/fakeLeads.ts`). `findLeads()` in `lib/findLeads.ts` is the one function to replace with a real data source; keep its return shape.
- `lib/draftNote.ts` is a fixed template that quotes only the post and the user's own words. It must not state facts about the author that aren't in the post.
- Anything that needs a secret runs only in `lib/` or `app/api/`, never in a `"use client"` file. Keys go in git-ignored `.env.local`; `.env.example` lists the names.

## Rules

- Keep code simple.
- Never put API keys in code. Read them from environment variables.
- Never send messages. Only draft them for the user to review and send themselves.
