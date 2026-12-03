import type { Lead } from "./types";

// FAKE sample data for v1. Names, posts and URLs are invented.
export const fakeLeads: Lead[] = [
  {
    name: "Maya Brooks",
    headline: "Founder at Brooks Studio, brand designer",
    post: "Third week in a row I'm chasing late invoices instead of designing. There has to be a better way to handle billing as a freelancer.",
    url: "https://example.com/fake-post/1",
    postedAt: "2026-10-26",
  },
  {
    name: "Daniel Okafor",
    headline: "Head of Growth at Tidyloop (SaaS)",
    post: "Our organic traffic has been flat for 6 months. Looking for someone who actually understands SEO for B2B SaaS, not just keyword stuffing.",
    url: "https://example.com/fake-post/2",
    postedAt: "2026-10-25",
  },
  {
    name: "Priya Nair",
    headline: "Solo consultant, operations for small clinics",
    post: "I spend my Sundays writing proposals from scratch. Every client wants a slightly different scope and I'm tired of copy-pasting.",
    url: "https://example.com/fake-post/3",
    postedAt: "2026-10-24",
  },
  {
    name: "Tom Becker",
    headline: "CEO at Becker & Sons Plumbing",
    post: "Our website looks like it's from 2012 and we get zero leads from it. Anyone know a good freelancer who does copywriting and a simple redesign?",
    url: "https://example.com/fake-post/4",
    postedAt: "2026-10-23",
  },
  {
    name: "Lena Fischer",
    headline: "Marketing lead at a 20-person agency",
    post: "Hiring season again. Does anyone have a tool to track freelancer hours and invoices in one place? Spreadsheets are killing us.",
    url: "https://example.com/fake-post/5",
    postedAt: "2026-10-22",
  },
];

// FAKE Reddit posts, added when the search names Reddit communities. Invented, no profile links.
export const fakeRedditLeads: Lead[] = [
  {
    name: "u/inkandinvoices",
    headline: "r/freelance",
    post: "Client is now 45 days late on a $1,800 invoice and stopped answering emails. I'm a solo illustrator and this is half my month. How do you all handle chasing payments without burning the relationship?",
    url: "https://example.com/fake-post/r1",
    postedAt: "2026-10-27",
    source: "reddit",
  },
  {
    name: "u/quietconsultant",
    headline: "r/consulting",
    post: "Every month I lose a full day building invoices by hand from my time sheets. Is there something simple that does this for a one-person consultancy?",
    url: "https://example.com/fake-post/r2",
    postedAt: "2026-10-25",
    source: "reddit",
  },
];
