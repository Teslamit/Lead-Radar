# Lead Radar: Spec

## Problem
Freelancers and consultants find clients by hand: scrolling LinkedIn, guessing who has a need, then writing cold notes from scratch. The best leads are people who just said they have a problem, and those posts are easy to miss.

## Who
Freelancers and consultants selling their own services, doing outreach themselves.

## Solution
The user fills in three boxes: what their product/service does, who it's for, and 3 keywords. Lead Radar returns recent LinkedIn posts from people describing a matching problem. Each result shows the author, a link to the post, and a short drafted note the user can edit and send on their own.

- **Free:** a small number of searches per week.
- **Paid:** a higher search limit.

## Non-goals
- Never sends messages. Drafts only; the user sends manually.
- Never fakes personalization: no invented facts about the author and no claimed prior relationship. Drafts reference only what is in the post.
- No auto-connecting, auto-following, or any automated action on a LinkedIn account (not requested as a "never", but out of scope for v1).
- No CRM, scheduling, or follow-up sequences.

## Success metric
A user can go from the three boxes to at least one post worth replying to, with a draft they'd send after light edits, in under 2 minutes. Track: share of searches where the user copies at least one draft.

## Open questions
- **Data source:** how do we get recent LinkedIn posts (official API, a third-party provider, or user-pasted posts)? This decides feasibility and LinkedIn terms-of-service risk.
- **Matching:** keyword search alone, or an LLM to judge whether a post shows a real need?
- **Limits:** what counts as a "search" and what are the free/paid caps and price?
- **Privacy:** how long, if at all, do we keep post and author data?
- **Draft quality:** how do we check a draft stays factual to the post?
