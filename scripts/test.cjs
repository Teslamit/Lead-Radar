// Automated tests: npm test
// Starts its OWN copy of the app on port 3100 with a throwaway database and no Apify, Gemini,
// Razorpay or email keys, so it costs nothing, uses the 5 fake leads, and never touches real data.
// It checks sign-up, email confirmation, search limits, the background jobs and their refunds,
// samples, sign-in throttling, password reset, payment checks, account deletion and headers.
const { spawn } = require("child_process");
const fs = require("fs");
const os = require("os");
const path = require("path");
const crypto = require("crypto");
const { DatabaseSync } = require("node:sqlite");

const root = path.join(__dirname, "..");
const PORT = 3100;
const BASE = `http://localhost:${PORT}`;
const tmp = fs.mkdtempSync(path.join(os.tmpdir(), "lead-radar-test-"));
const DB_PATH = path.join(tmp, "test.db");
const KEY_SECRET = "lead-radar-test-key-secret";

let serverLog = "";
let passed = 0;
const failed = [];

function check(name, ok, detail = "") {
  if (ok) {
    passed++;
    console.log(`  ok    ${name}`);
  } else {
    failed.push(name);
    console.log(`  FAIL  ${name}${detail ? "  -> " + detail : ""}`);
  }
}

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

// one "browser" per person: keeps their sign-in cookie
function person(ip) {
  let cookie = "";
  return {
    ip,
    async call(url, { method = "GET", body, raw = false } = {}) {
      const res = await fetch(BASE + url, {
        method,
        redirect: "manual",
        headers: { "Content-Type": "application/json", "X-Forwarded-For": ip, ...(cookie ? { Cookie: cookie } : {}) },
        body: body ? JSON.stringify(body) : undefined,
      });
      for (const c of res.headers.getSetCookie?.() ?? []) {
        const [pair] = c.split(";");
        if (pair.startsWith("lr_session=")) cookie = /=;?$/.test(pair) || c.includes("Max-Age=0") || /expires=Thu, 01 Jan 1970/i.test(c) ? "" : pair;
      }
      let json = null;
      try {
        json = await res.json();
      } catch {}
      return { status: res.status, json, location: res.headers.get("location") };
    },
  };
}

async function waitForJob(who, jobId, seconds = 40) {
  for (let i = 0; i < seconds; i++) {
    const r = await who.call(`/api/jobs/${jobId}`);
    if (r.json && r.json.status !== "running") return r.json;
    await sleep(1000);
  }
  return null;
}

const logLink = (kind, email) => {
  const m = serverLog.match(new RegExp(`\\[dev\\] ${kind} link for ${email.replace(/[.+]/g, "\\$&")}: (\\S+)`));
  return m ? m[1] : null;
};

// Sign-up does not sign in: open the emailed confirm link, then sign in.
async function confirmAndSignIn(who, email, password) {
  await sleep(800);
  const link = logLink("Email verification", email);
  if (link) await who.call(new URL(link).pathname + new URL(link).search);
  return who.call("/api/auth/login", { method: "POST", body: { email, password } });
}

// Puts an account on a plan directly in the database (paid features are tested without a payment).
function setPlan(email, plan) {
  const db = new DatabaseSync(DB_PATH);
  db.prepare("UPDATE users SET plan = ? WHERE email = ?").run(plan, email);
  db.close();
}

async function waitlistChecks() {
  // A separate copy of the app with sign-ups closed. It has its own port, database and build folder.
  const port = 3101;
  const base = `http://localhost:${port}`;
  const env = {
    ...process.env,
    PORT: String(port),
    DB_PATH: path.join(tmp, "waitlist.db"),
    NEXT_DIST_DIR: ".next-test2",
    APIFY_TOKEN: "",
    GEMINI_API_KEY: "",
    RESEND_API_KEY: "",
    LAUNCH_MODE: "waitlist",
    APP_URL: base,
    NODE_ENV: "development",
  };
  const child = spawn(process.execPath, [path.join(root, "node_modules", "next", "dist", "bin", "next"), "dev", "-p", String(port)], {
    cwd: root,
    env,
    stdio: ["ignore", "pipe", "pipe"],
  });
  let log = "";
  child.stdout.on("data", (d) => (log += d));
  child.stderr.on("data", (d) => (log += d));
  const post = async (url, body, ip) => {
    const res = await fetch(base + url, { method: "POST", headers: { "Content-Type": "application/json", "X-Forwarded-For": ip }, body: JSON.stringify(body) });
    return { status: res.status, json: await res.json().catch(() => null) };
  };
  try {
    let up = false;
    for (let i = 0; i < 120 && !up; i++) {
      try {
        up = (await fetch(base + "/api/me")).status === 200;
      } catch {}
      if (!up) await sleep(1000);
    }
    if (!up) throw new Error("waitlist test server did not start:\n" + log.slice(-800));

    console.log("\nwaitlist mode (sign-ups closed)");
    const me = await (await fetch(base + "/api/me")).json();
    check("the page is told sign-ups are closed", me.signupsClosed === true);
    const su = await post("/api/auth/signup", { email: "new@example.com", password: "correct horse battery" }, "10.9.0.1");
    check("sign-up is refused while closed", su.status === 403 && su.json?.waitlist === true);
    check("a bad waitlist email is refused", (await post("/api/waitlist", { email: "nope" }, "10.9.0.2")).status === 400);
    const w1 = await post("/api/waitlist", { email: "early@example.com" }, "10.9.0.3");
    const w2 = await post("/api/waitlist", { email: "early@example.com" }, "10.9.0.4");
    check("joining the waitlist works", w1.status === 200 && w1.json?.ok === true);
    check("same answer if the email is already on the list", w2.status === 200 && w2.json?.message === w1.json?.message);
    const db = new DatabaseSync(path.join(tmp, "waitlist.db"));
    check("the email is stored once", db.prepare("SELECT COUNT(*) AS c FROM waitlist WHERE email = ?").get("early@example.com").c === 1);
    db.close();
    const s = [];
    for (let i = 0; i < 6; i++) s.push((await post("/api/waitlist", { email: `w${i}@example.com` }, "10.9.0.9")).status);
    check("the waitlist is limited per address (429 after 5)", s[5] === 429, s.join(","));
    const home = await (await fetch(base + "/")).text();
    check("the front page offers early access", home.includes("Get early access"));
  } finally {
    if (child.exitCode === null) {
      if (process.platform === "win32") spawn("taskkill", ["/pid", String(child.pid), "/T", "/F"], { stdio: "ignore" });
      else child.kill();
    }
  }
}

// Stops only a test server we started (and its helper processes) and waits until it is gone.
async function stopServer(child) {
  if (!child || child.exitCode !== null) return;
  const gone = new Promise((r) => child.once("exit", r));
  if (process.platform === "win32") spawn("taskkill", ["/pid", String(child.pid), "/T", "/F"], { stdio: "ignore" });
  else child.kill();
  await gone;
  await sleep(1000);
}

// The normal setting: no email confirmation. Runs on a restarted test server with the same database.
async function noConfirmationChecks() {
  const GOOD = "correct horse battery";
  console.log("\nemail confirmation switched off (the default)");
  const n = person("10.0.7.1");
  const email = "noconfirm@example.com";
  const su = await n.call("/api/auth/signup", { method: "POST", body: { email, password: GOOD } });
  check("sign-up signs you in", su.status === 200 && su.json?.signedIn === true);
  const me = await n.call("/api/me");
  check("and the account counts as confirmed", me.json?.user?.email === email && me.json?.needsVerification === false);
  check("a new account can run a sample at once", (await n.call("/api/sample", { method: "POST", body: { product: "I automate invoicing", audience: "Freelancers", keywords: "invoicing" } })).status === 202);
  await sleep(500);
  check("no confirm link is sent", !logLink("Email verification", email));
  const old = person("10.0.7.2"); // b@example.com signed up while confirmation was on and never confirmed
  check("an account that never confirmed can sign in", (await old.call("/api/auth/login", { method: "POST", body: { email: "b@example.com", password: GOOD } })).status === 200);
  const db = new DatabaseSync(DB_PATH);
  check("the database still shows it as unconfirmed", db.prepare("SELECT email_verified AS v FROM users WHERE email = ?").get("b@example.com").v === 0);
  db.close();
}

async function startServer(extraEnv = {}) {
  const env = {
    ...process.env,
    PORT: String(PORT),
    DB_PATH,
    NEXT_DIST_DIR: ".next-test",
    // empty (not missing) so .env.local can't switch the real keys back on
    APIFY_TOKEN: "",
    GEMINI_API_KEY: "",
    RESEND_API_KEY: "",
    // no key id, so checkout can't reach Razorpay; the secret lets the signature check be tested
    RAZORPAY_KEY_ID: "",
    RAZORPAY_KEY_SECRET: KEY_SECRET,
    APP_URL: BASE,
    SAMPLE_DAILY_CAP: "100",
    CONTACT_EMAIL: "help@example.com",
    CRON_SECRET: "test-cron-secret",
    EMAIL_CONFIRMATION: "on", // the main checks cover it; noConfirmationChecks() covers it switched off
    NODE_ENV: "development",
    ...extraEnv,
  };
  const child = spawn(process.execPath, [path.join(root, "node_modules", "next", "dist", "bin", "next"), "dev", "-p", String(PORT)], {
    cwd: root,
    env,
    stdio: ["ignore", "pipe", "pipe"],
  });
  child.stdout.on("data", (d) => (serverLog += d));
  child.stderr.on("data", (d) => (serverLog += d));
  for (let i = 0; i < 120; i++) {
    try {
      const r = await fetch(BASE + "/api/me");
      if (r.status === 200) return child;
    } catch {}
    if (child.exitCode !== null) throw new Error("test server stopped early:\n" + serverLog.slice(-1500));
    await sleep(1000);
  }
  throw new Error("test server did not start in 2 minutes:\n" + serverLog.slice(-1500));
}

async function run() {
  const GOOD = "correct horse battery";

  console.log("\nsecurity headers");
  {
    const res = await fetch(BASE + "/");
    check("nosniff header", res.headers.get("x-content-type-options") === "nosniff");
    check("frame protection header", res.headers.get("x-frame-options") === "DENY");
    check("referrer policy header", !!res.headers.get("referrer-policy"));
  }

  console.log("\nsign-up");
  const a = person("10.0.0.1");
  const emailA = "a@example.com";
  check("rejects a bad email", (await a.call("/api/auth/signup", { method: "POST", body: { email: "nope", password: GOOD } })).status === 400);
  check("rejects a short password", (await a.call("/api/auth/signup", { method: "POST", body: { email: emailA, password: "short" } })).status === 400);
  check("creates an account", (await a.call("/api/auth/signup", { method: "POST", body: { email: emailA, password: GOOD } })).status === 200);
  check("refuses a duplicate email", (await person("10.0.0.2").call("/api/auth/signup", { method: "POST", body: { email: emailA, password: GOOD } })).status === 409);
  check("a search needs sign-in", (await person("10.0.0.3").call("/api/search", { method: "POST", body: {} })).status === 401);

  console.log("\nemail confirmation");
  const search = (who, extra = {}) =>
    who.call("/api/search", { method: "POST", body: { product: "I automate invoicing for freelancers", audience: "Freelancers", keywords: "invoicing, billing", ...extra } });
  {
    check("sign-up does not sign you in", (await search(a)).status === 401);
    const early = await a.call("/api/auth/login", { method: "POST", body: { email: emailA, password: GOOD } });
    check("an unconfirmed account cannot sign in (403)", early.status === 403 && early.json?.unverified === true);
    const resendA = await a.call("/api/auth/resend-verification", { method: "POST", body: { email: emailA } });
    const resendX = await a.call("/api/auth/resend-verification", { method: "POST", body: { email: "nobody@example.com" } });
    check("resend answers the same whether or not the email exists", resendA.status === 200 && resendA.json?.message === resendX.json?.message);
    await sleep(500);
    const link = logLink("Email verification", emailA);
    check("a confirm link was sent", !!link);
    if (link) {
      const url = new URL(link);
      const v = await a.call(url.pathname + url.search);
      check("the link confirms the email and redirects", v.status >= 300 && v.status < 400 && /verified=1/.test(v.location || ""));
      const again = await a.call(url.pathname + url.search);
      check("opening the link again still works (email scanners open links first)", /verified=1/.test(again.location || ""));
    }
    check("a made-up link is refused", /verified=0/.test((await a.call("/api/auth/verify?token=" + "0".repeat(64))).location || ""));
    check("after confirming, sign-in works", (await a.call("/api/auth/login", { method: "POST", body: { email: emailA, password: GOOD } })).status === 200);
    check("/api/me now shows confirmed", (await a.call("/api/me")).json?.needsVerification === false);
  }

  console.log("\nfree plan: samples only, paid features locked");
  {
    const s = await search(a);
    check("a free account cannot run a full search (402)", s.status === 402 && s.json?.upgrade === true);
    check("a free account cannot use saved leads (402)", (await a.call("/api/leads")).status === 402);
    // 503 = let through, then stopped only because the test copy has no AI key
    check("a free account may fill from a website", (await a.call("/api/profile", { method: "POST", body: { url: "example.com" } })).status === 503);
    check("a free account has no searches", (await a.call("/api/me")).json?.left === 0);
    check("a visitor cannot run a sample (401)", (await person("10.0.1.9").call("/api/sample", { method: "POST", body: { product: "x", audience: "y", keywords: "z" } })).status === 401);
  }
  setPlan(emailA, "starter");

  console.log("\nsearch, jobs and limits (fake leads, Starter plan)");
  let firstJob = null;
  {
    const r = await search(a);
    check("a search starts at once (202 with a job id)", r.status === 202 && /^[0-9a-f]{32}$/.test(r.json?.jobId || ""));
    firstJob = r.json?.jobId;
    const job = firstJob && (await waitForJob(a, firstJob));
    check("the job finishes with 5 leads", job?.status === "done" && job.result?.leads?.length === 5, JSON.stringify(job)?.slice(0, 160));
    check("leads are marked as sample data", job?.result?.sample === true);
    check("one search was used (49 left)", job?.result?.left === 49);
    const scores = job?.result?.leads?.map((l) => l.score) ?? [];
    check("leads are sorted best first", scores.every((s, i) => i === 0 || scores[i - 1] >= s));
    check("a search without Reddit communities has only LinkedIn leads", (job?.result?.leads ?? []).every((l) => l.source !== "reddit"));

    // Reddit communities: names are tidied ("r/x", full links), bad ones dropped, at most 3 kept
    const rj = await search(a, { communities: "r/freelance, https://www.reddit.com/r/consulting/, not a name!!, x" });
    const rjob = rj.json?.jobId && (await waitForJob(a, rj.json.jobId));
    const rleads = rjob?.result?.leads ?? [];
    const reddit = rleads.filter((l) => l.source === "reddit");
    check("naming Reddit communities adds Reddit leads (5 + 2 fake)", rjob?.status === "done" && rleads.length === 7 && reddit.length === 2, JSON.stringify(rjob)?.slice(0, 160));
    check("a Reddit draft greets the username and names the community", reddit.some((l) => l.draft.startsWith('Hi inkandinvoices, I saw your post in r/freelance: "')), reddit[0]?.draft);
    check("a LinkedIn draft does not name a community", rleads.filter((l) => l.source !== "reddit").every((l) => !l.draft.includes(" in r/")));

    const b = person("10.0.0.4");
    await b.call("/api/auth/signup", { method: "POST", body: { email: "b@example.com", password: GOOD } });
    check("another person cannot read the job", (await b.call(`/api/jobs/${firstJob}`)).status === 404);
    check("a signed-out visitor cannot read the job", (await person("10.0.0.5").call(`/api/jobs/${firstJob}`)).status === 404);
    check("a made-up job id is refused", (await a.call("/api/jobs/not-a-job")).status === 404);

    const dbu = new DatabaseSync(DB_PATH);
    dbu.prepare("UPDATE usage SET count = 50 WHERE user_id = (SELECT id FROM users WHERE email = ?) AND period NOT LIKE 'sample:%'").run(emailA);
    dbu.close();
    const over = await search(a);
    check("a search past the plan's 50 is refused (402)", over.status === 402 && over.json?.limitReached === true);
    check("/api/me shows 0 searches left", (await a.call("/api/me")).json?.left === 0);
  }

  console.log("\nlost searches are given back");
  {
    const db = new DatabaseSync(DB_PATH);
    const u = db.prepare("SELECT id FROM users WHERE email = ?").get(emailA);
    db.prepare("INSERT INTO search_jobs (id, user_id, kind, status, refund, created_at) VALUES (?, ?, 'search', 'running', ?, ?)").run(
      "e".repeat(32),
      u.id,
      JSON.stringify({ type: "search", userId: u.id }),
      Date.now() - 11 * 60 * 1000
    );
    db.close();
    const first = await a.call(`/api/jobs/${"e".repeat(32)}`);
    check("a search stuck for 11 minutes is stopped", first.json?.status === "failed");
    check("and the search is given back (1 left)", (await a.call("/api/me")).json?.left === 1);
    await a.call(`/api/jobs/${"e".repeat(32)}`);
    check("it is given back only once", (await a.call("/api/me")).json?.left === 1);
  }

  console.log("\nresults are deleted after 2 hours");
  {
    const db = new DatabaseSync(DB_PATH);
    const u = db.prepare("SELECT id FROM users WHERE email = ?").get(emailA);
    db.prepare("INSERT INTO search_jobs (id, user_id, kind, status, result, created_at, finished_at) VALUES (?, ?, 'search', 'done', ?, ?, ?)").run(
      "f".repeat(32), u.id, JSON.stringify({ leads: [{ name: "Old" }] }), Date.now() - 3 * 60 * 60 * 1000, Date.now() - 3 * 60 * 60 * 1000
    );
    await a.call("/api/me"); // any visit clears old results
    const left = db.prepare("SELECT COUNT(*) AS c FROM search_jobs WHERE id = ?").get("f".repeat(32)).c;
    db.close();
    check("a 3-hour-old finished result is deleted", left === 0);
    check("a recent finished result is still there", (await a.call(`/api/jobs/${firstJob}`)).status === 200);
  }

  console.log("\nfree samples");
  {
    const sample = (who, extra = {}) =>
      who.call("/api/sample", { method: "POST", body: { product: "I automate invoicing", audience: "Freelancers", keywords: "invoicing", ...extra } });
    check("a visitor's sample is refused (401)", (await sample(person("10.0.1.1"))).status === 401);
    const f = person("10.0.1.2");
    await f.call("/api/auth/signup", { method: "POST", body: { email: "f@example.com", password: GOOD } });
    check("an unconfirmed account cannot run a sample (401)", (await sample(f)).status === 401);
    await confirmAndSignIn(f, "f@example.com", GOOD);
    const s1 = await sample(f);
    check("a free account's first sample starts", s1.status === 202);
    const sj = s1.json?.jobId && (await waitForJob(f, s1.json.jobId));
    check("a sample shows exactly one lead", sj?.status === "done" && !!sj.result?.lead && sj.result.triesLeft === 1);
    check("a free account's second sample starts", (await sample(f)).status === 202);
    const s3 = await sample(f);
    check("a free account gets 2 samples a month", s3.status === 403 && s3.json?.limitReached === true);
    check("/api/me reports 0 samples left", (await f.call("/api/me")).json?.sampleLeft === 0);
    check("a Starter account gets its own samples", (await sample(a)).status === 202);
  }


  console.log("\nsaved leads");
  {
    const lead = (n, extra = {}) => ({
      url: `https://example.com/saved-post/${n}`, name: "Pat Example", headline: "Freelance designer",
      post: "Chasing a late invoice again this week and it is wearing me out.", postedAt: "2026-10-30", score: 8,
      reason: "Describes a current problem", draft: "Hi Pat, I saw your post.", ...extra,
    });
    const save = (who, l, extra = {}) => who.call("/api/leads", { method: "POST", body: { lead: l, ...extra } });
    check("saved leads need sign-in (401)", (await person("10.0.6.1").call("/api/leads")).status === 401);
    check("saving needs sign-in (401)", (await save(person("10.0.6.2"), lead(1))).status === 401);

    check("a lead can be saved", (await save(a, lead(1))).json?.saved === true);
    check("saving the same post again changes nothing", (await save(a, lead(1))).json?.saved === false);
    check("a non-web link is refused (400)", (await save(a, lead(2, { url: "javascript:alert(1)" }))).status === 400);
    check("a lead with no post is refused (400)", (await save(a, lead(3, { post: "   " }))).status === 400);
    await save(a, lead(4), { list: "  Warm   leads " });
    const all = await a.call("/api/leads");
    check("the list shows both leads", all.json?.leads?.length === 2);
    check("lists are General plus the tidied new name", all.json?.lists?.join("|") === "General|Warm leads", JSON.stringify(all.json?.lists));
    check("both start as New", all.json?.counts?.new === 2);
    check("?urls=1 returns only the links", (await a.call("/api/leads?urls=1")).json?.urls?.length === 2);

    // the author's LinkedIn profile link: only a plain https linkedin.com/in/... address is kept
    await save(a, lead(5, { profileUrl: "https://uk.linkedin.com/in/pat-example/?utm_source=x#top" }));
    await save(a, lead(6, { profileUrl: "javascript:alert(1)" }));
    await save(a, lead(7, { profileUrl: "https://evil.example.com/in/pat" }));
    await save(a, lead(8, { profileUrl: "https://www.linkedin.com/company/acme" }));
    const withProfiles = (await a.call("/api/leads")).json.leads;
    const profileOf = (n) => withProfiles.find((l) => l.url.endsWith("/" + n))?.profileUrl;
    check("a LinkedIn profile link is kept, tidied (no query or fragment)", profileOf(5) === "https://www.linkedin.com/in/pat-example/", String(profileOf(5)));
    check("a lead saved without a profile link has none", profileOf(1) === "");
    check("a javascript: profile link is dropped", profileOf(6) === "");
    check("a profile link on another site is dropped", profileOf(7) === "");
    check("a LinkedIn company page is not a profile link", profileOf(8) === "");
    for (const n of [5, 6, 7, 8]) await a.call(`/api/leads/${withProfiles.find((l) => l.url.endsWith("/" + n)).id}`, { method: "DELETE" });

    // Reddit profile links: reddit.com/user/name or /u/name, tidied; a subreddit link is not a profile
    await save(a, lead(9, { profileUrl: "https://old.reddit.com/u/Pat_Example/?utm=x" }));
    await save(a, lead(10, { profileUrl: "https://www.reddit.com/r/freelance/" }));
    const rp = (await a.call("/api/leads")).json.leads;
    const rpOf = (n) => rp.find((l) => l.url.endsWith("/" + n))?.profileUrl;
    check("a Reddit profile link is kept, tidied", rpOf(9) === "https://www.reddit.com/user/Pat_Example/", String(rpOf(9)));
    check("a subreddit link is not a profile link", rpOf(10) === "");
    for (const n of [9, 10]) await a.call(`/api/leads/${rp.find((l) => l.url.endsWith("/" + n)).id}`, { method: "DELETE" });

    const id1 = all.json.leads.find((l) => l.url.endsWith("/1")).id;
    const p1 = await a.call(`/api/leads/${id1}`, { method: "PATCH", body: { status: "contacted", note: "Sent a note Tuesday", list: "Warm leads", draft: "Edited draft" } });
    const l1 = p1.json?.lead;
    check("status, note, list and draft can be changed", p1.status === 200 && l1?.status === "contacted" && l1?.note === "Sent a note Tuesday" && l1?.list === "Warm leads" && l1?.draft === "Edited draft");
    check("an unknown status is refused (400)", (await a.call(`/api/leads/${id1}`, { method: "PATCH", body: { status: "boss" } })).status === 400);
    check("counts follow the statuses", (await a.call("/api/leads")).json?.counts?.contacted === 1);
    check("long notes are cut to 1000 characters", (await a.call(`/api/leads/${id1}`, { method: "PATCH", body: { note: "x".repeat(5000) } })).json?.lead?.note?.length === 1000);

    // follow-up reminders
    const day = 24 * 60 * 60 * 1000;
    const near = (at, days) => typeof at === "number" && Math.abs(at - (Date.now() + days * day)) < 60_000;
    check("marking a lead contacted sets a reminder in 3 days", near(l1?.followUpAt, 3), String(l1?.followUpAt));
    const p7 = await a.call(`/api/leads/${id1}`, { method: "PATCH", body: { followUpDays: 7 } });
    check("the reminder can be moved to 7 days", near(p7.json?.lead?.followUpAt, 7));
    check("an unknown reminder time is refused (400)", (await a.call(`/api/leads/${id1}`, { method: "PATCH", body: { followUpDays: 5 } })).status === 400);
    const cron = (secret) => fetch(BASE + "/api/cron/reminders", { headers: secret ? { Authorization: `Bearer ${secret}` } : {} }).then(async (r) => ({ status: r.status, json: await r.json().catch(() => null) }));
    check("the reminder job needs the cron secret (401)", (await cron()).status === 401 && (await cron("wrong")).status === 401);
    check("nothing is due yet, so no email", (await cron("test-cron-secret")).json?.emails === 0);
    const dbr = new DatabaseSync(DB_PATH);
    dbr.prepare("UPDATE saved_leads SET follow_up_at = ? WHERE id = ?").run(Date.now() - 1000, id1);
    dbr.close();
    check("a due reminder sends one email", (await cron("test-cron-secret")).json?.emails === 1);
    await sleep(300);
    check("the email names the lead", new RegExp("\\[dev\\] Follow-up reminder for " + emailA.replace(".", "\\.") + ": Pat Example").test(serverLog));
    check("the same reminder is emailed only once", (await cron("test-cron-secret")).json?.emails === 0);
    check("reminder emails can be turned off", (await a.call("/api/account/settings", { method: "POST", body: { reminderEmails: false } })).json?.reminderEmails === false);
    await a.call(`/api/leads/${id1}`, { method: "PATCH", body: { followUpDays: 1 } });
    const dbr2 = new DatabaseSync(DB_PATH);
    dbr2.prepare("UPDATE saved_leads SET follow_up_at = ? WHERE id = ?").run(Date.now() - 1000, id1);
    dbr2.close();
    check("with emails off, a due reminder sends nothing", (await cron("test-cron-secret")).json?.emails === 0);
    await a.call("/api/account/settings", { method: "POST", body: { reminderEmails: true } });
    const replied = await a.call(`/api/leads/${id1}`, { method: "PATCH", body: { status: "replied" } });
    check("a reply clears the reminder", replied.json?.lead?.followUpAt === null);
    await a.call(`/api/leads/${id1}`, { method: "PATCH", body: { status: "contacted" } }); // back as it was for the checks below
    check("a bad id is 404", (await a.call("/api/leads/abc", { method: "DELETE" })).status === 404);

    // a second, confirmed person must not see or touch the first person's leads
    const o = person("10.0.6.5");
    const oEmail = "o@example.com";
    await o.call("/api/auth/signup", { method: "POST", body: { email: oEmail, password: GOOD } });
    check("a new account is not signed in until confirmed (401)", (await o.call("/api/leads")).status === 401);
    await confirmAndSignIn(o, oEmail, GOOD);
    setPlan(oEmail, "starter");
    check("another person starts with nothing", (await o.call("/api/leads")).json?.leads?.length === 0);
    check("another person cannot change my lead (404)", (await o.call(`/api/leads/${id1}`, { method: "PATCH", body: { status: "won" } })).status === 404);
    check("another person cannot delete my lead (404)", (await o.call(`/api/leads/${id1}`, { method: "DELETE" })).status === 404);
    check("my lead is untouched", (await a.call("/api/leads")).json?.leads?.find((l) => l.id === id1)?.status === "contacted");
    check("each person has their own list (the same post can be saved by both)", (await save(o, lead(1))).json?.saved === true);

    // the per-account limit
    const dbs = new DatabaseSync(DB_PATH);
    const aId = dbs.prepare("SELECT id FROM users WHERE email = ?").get(emailA).id;
    const have = dbs.prepare("SELECT COUNT(*) AS c FROM saved_leads WHERE user_id = ?").get(aId).c;
    const ins = dbs.prepare("INSERT INTO saved_leads (user_id, url, name, post, saved_at, updated_at) VALUES (?, ?, 'Filler', 'filler post text', 1, 1)");
    for (let i = 0; i < 200 - have; i++) ins.run(aId, `https://example.com/filler/${i}`);
    dbs.close();
    const full = await save(a, lead(99));
    check("at 200 saved leads, saving another is refused (403)", full.status === 403 && full.json?.limitReached === true);

    check("a lead can be removed", (await a.call(`/api/leads/${id1}`, { method: "DELETE" })).status === 200);
    check("removed means gone", (await a.call("/api/leads")).json?.leads?.every((l) => l.id !== id1));
    const wiped = await a.call("/api/leads", { method: "DELETE" });
    check("Delete all removes every saved lead", wiped.status === 200 && wiped.json?.deleted >= 1 && (await a.call("/api/leads")).json?.leads?.length === 0);
    check("and does not touch other people's", (await o.call("/api/leads")).json?.leads?.length === 1);
  }

  console.log("\nsign-in throttle");
  {
    const t = person("10.0.2.1");
    await t.call("/api/auth/signup", { method: "POST", body: { email: "t@example.com", password: GOOD } });
    await confirmAndSignIn(t, "t@example.com", GOOD);
    const statuses = [];
    for (let i = 0; i < 5; i++) statuses.push((await t.call("/api/auth/login", { method: "POST", body: { email: "t@example.com", password: "wrong password" + i } })).status);
    check("5 wrong passwords are 401", statuses.every((s) => s === 401));
    const locked = await t.call("/api/auth/login", { method: "POST", body: { email: "t@example.com", password: GOOD } });
    check("then even the right password is blocked (429)", locked.status === 429);
    check("a different address can still sign in", (await person("10.0.2.2").call("/api/auth/login", { method: "POST", body: { email: "t@example.com", password: GOOD } })).status === 200);
  }

  console.log("\npassword reset");
  {
    const r = person("10.0.3.1");
    await r.call("/api/auth/signup", { method: "POST", body: { email: "r@example.com", password: GOOD } });
    const f1 = await r.call("/api/auth/forgot", { method: "POST", body: { email: "r@example.com" } });
    const f2 = await r.call("/api/auth/forgot", { method: "POST", body: { email: "nobody@example.com" } });
    check("same answer whether or not the email exists", f1.status === 200 && f2.status === 200 && f1.json?.message === f2.json?.message);
    await sleep(500);
    const link = logLink("Password reset", "r@example.com");
    check("a reset link was sent", !!link);
    if (link) {
      const token = new URL(link).searchParams.get("reset");
      check("too-short new password is refused", (await r.call("/api/auth/reset", { method: "POST", body: { token, password: "short" } })).status === 400);
      check("the link sets a new password", (await r.call("/api/auth/reset", { method: "POST", body: { token, password: "a brand new password" } })).status === 200);
      check("the link works only once", (await r.call("/api/auth/reset", { method: "POST", body: { token, password: "another password 1" } })).status === 400);
      check("the old password no longer works", (await person("10.0.3.2").call("/api/auth/login", { method: "POST", body: { email: "r@example.com", password: GOOD } })).status === 401);
      check("the new password works", (await person("10.0.3.3").call("/api/auth/login", { method: "POST", body: { email: "r@example.com", password: "a brand new password" } })).status === 200);
    }
  }

  console.log("\npayments");
  const w = person("10.0.4.1");
  const wEmail = "w@example.com";
  await w.call("/api/auth/signup", { method: "POST", body: { email: wEmail, password: GOOD } });
  await confirmAndSignIn(w, wEmail, GOOD);
  {
    // Orders are put in the database by hand (checkout can't reach Razorpay here); the page's
    // confirm call is then tested with signatures made the way Razorpay makes them.
    const db = new DatabaseSync(DB_PATH);
    const wid = db.prepare("SELECT id FROM users WHERE email = ?").get(wEmail).id;
    const otherId = db.prepare("SELECT id FROM users WHERE id != ? LIMIT 1").get(wid).id;
    const order = db.prepare("INSERT INTO payments (order_id, user_id, plan, amount, created_at) VALUES (?, ?, ?, ?, ?)");
    order.run("order_W1", wid, "pro", 249900, Date.now());
    order.run("order_W2", wid, "starter", 79900, Date.now());
    order.run("order_W3", wid, "pro", 249900, Date.now());
    order.run("order_X", otherId, "pro", 249900, Date.now());
    db.close();
    const DAY = 24 * 60 * 60 * 1000;
    const sign = (o, p, secret = KEY_SECRET) => crypto.createHmac("sha256", secret).update(`${o}|${p}`).digest("hex");
    const verify = (o, p, s) => w.call("/api/checkout/verify", { method: "POST", body: { orderId: o, paymentId: p, signature: s ?? sign(o, p) } });
    const plan = async () => (await w.call("/api/me")).json?.user?.planId;
    const until = () => {
      const d = new DatabaseSync(DB_PATH);
      const v = Number(d.prepare("SELECT plan_until AS u FROM users WHERE id = ?").get(wid).u);
      d.close();
      return v;
    };

    check("checkout needs sign-in (401)", (await person("10.0.4.9").call("/api/checkout", { method: "POST", body: { plan: "starter" } })).status === 401);
    check("checkout refuses the Free plan (400)", (await w.call("/api/checkout", { method: "POST", body: { plan: "free" } })).status === 400);
    check("checkout says when payments aren't set up (503)", (await w.call("/api/checkout", { method: "POST", body: { plan: "starter" } })).status === 503);
    check("confirming a payment needs sign-in (401)", (await person("10.0.4.9").call("/api/checkout/verify", { method: "POST", body: {} })).status === 401);
    check("a signature made with another secret is refused (400)", (await verify("order_W1", "pay_1", sign("order_W1", "pay_1", "some-other-secret"))).status === 400);
    check("a signature for a different payment is refused (400)", (await verify("order_W1", "pay_1", sign("order_W1", "pay_2"))).status === 400);
    check("and nothing changes", (await plan()) === "free");
    check("another account's order can't be used (404)", (await verify("order_X", "pay_X")).status === 404);
    check("a correctly signed payment makes the user Pro", (await verify("order_W1", "pay_1")).status === 200 && (await plan()) === "pro");
    check("Pro has 250 searches", (await w.call("/api/me")).json?.left === 250);
    const u1 = until();
    check("for 30 days", Math.abs(u1 - (Date.now() + 30 * DAY)) < 60000);
    check("the same payment sent twice counts once", (await verify("order_W1", "pay_1")).status === 200 && until() === u1);
    await verify("order_W3", "pay_3");
    check("paying for Pro again adds 30 days to the time left", until() === u1 + 30 * DAY);
    await verify("order_W2", "pay_2");
    check("paying for Starter switches the plan, 30 days from now", (await plan()) === "starter" && Math.abs(until() - (Date.now() + 30 * DAY)) < 60000);
    const edb = new DatabaseSync(DB_PATH);
    edb.prepare("UPDATE users SET plan_until = ? WHERE id = ?").run(Date.now() - 1000, wid);
    edb.close();
    check("an ended plan counts as Free", (await plan()) === "free");
    check("and paid features are locked again (402)", (await w.call("/api/leads")).status === 402);
    const rdb = new DatabaseSync(DB_PATH);
    rdb.prepare("UPDATE users SET plan_until = ? WHERE id = ?").run(Date.now() + 10 * DAY, wid);
    rdb.close();

    console.log("\naccount deletion");
    check("a wrong password is refused", (await w.call("/api/account/delete", { method: "POST", body: { password: "nope nope nope" } })).status === 401);
    await w.call("/api/leads", { method: "POST", body: { lead: { url: "https://example.com/w-saved", name: "Pat", post: "A saved post that must go with the account.", score: 7 } } });
    const wdb = new DatabaseSync(DB_PATH);
    check("the paid account saved a lead", wdb.prepare("SELECT COUNT(*) AS c FROM saved_leads WHERE user_id = ?").get(wid).c === 1);
    wdb.close();
    const del = await w.call("/api/account/delete", { method: "POST", body: { password: GOOD } });
    check("a paid account can be deleted (nothing renews)", del.status === 200);
    check("they are signed out", (await w.call("/api/me")).json?.user === null);
    check("they can no longer sign in", (await person("10.0.4.2").call("/api/auth/login", { method: "POST", body: { email: wEmail, password: GOOD } })).status === 401);
    const db2 = new DatabaseSync(DB_PATH);
    check("their data is gone from the database", db2.prepare("SELECT COUNT(*) AS c FROM users WHERE email = ?").get(wEmail).c === 0);
    check("their saved leads are gone too", db2.prepare("SELECT COUNT(*) AS c FROM saved_leads WHERE user_id = ?").get(wid).c === 0);
    check("and their payment records", db2.prepare("SELECT COUNT(*) AS c FROM payments WHERE user_id = ?").get(wid).c === 0);
    db2.close();
  }

  console.log("\npages and trust");
  {
    const get = async (url) => {
      const res = await fetch(BASE + url);
      return { status: res.status, text: await res.text(), type: res.headers.get("content-type") || "" };
    };
    for (const url of ["/", "/how-scoring-works", "/privacy", "/terms", "/contact"]) {
      check(`${url} loads`, (await get(url)).status === 200);
    }
    const how = await get("/how-scoring-works");
    check("the scoring page explains the score and its limits", how.text.includes("What the score means") && how.text.includes("Where it gets things wrong"));
    const missing = await get("/no-such-page");
    check("an unknown address shows a friendly 404", missing.status === 404 && missing.text.includes("Page not found"));
    const sec = await get("/.well-known/security.txt");
    check("security.txt lists the contact address", sec.status === 200 && sec.text.includes("Contact: mailto:help@example.com") && sec.text.includes("Expires:"));
    const sitemap = await get("/sitemap.xml");
    check("the sitemap lists the scoring page", sitemap.text.includes("/how-scoring-works"));
    const home = await get("/");
    check("the front page has a skip link", home.text.includes("Skip to content"));
    check("the front page has structured data", home.text.includes("application/ld+json") && home.text.includes('"Organization"'));
    check("the front page has a canonical address", /rel="canonical"/.test(home.text));
    check("the pricing small print is shown", home.text.includes("can be wrong"));
    check("the front page has the trust section", home.text.includes("You press send") && home.text.includes("It never sends for you"));
    check("the front page has the use-case section", home.text.includes("Your first ten clients"));
    check("the FAQ explains the difference from a keyword alert", home.text.includes("keyword alert"));
    check("the front page has no visitor sample form", !home.text.includes("Show me a sample lead"));
    check("the front page invites people to create an account to try it", home.text.includes("Try it free") && home.text.includes("/signup"));
    const dash = await fetch(BASE + "/dashboard", { redirect: "manual" });
    check("the dashboard sends visitors to sign-in", dash.status >= 300 && dash.status < 400 && /\/login/.test(dash.headers.get("location") || ""));
  }

  console.log("\nfill from my website (only public websites are read)");
  {
    const sp = person("10.0.2.1");
    await sp.call("/api/auth/signup", { method: "POST", body: { email: "site@example.com", password: GOOD } });
    await confirmAndSignIn(sp, "site@example.com", GOOD);
    setPlan("site@example.com", "starter");
    check("a visitor cannot fill from a website (401)", (await person("10.0.2.2").call("/api/profile", { method: "POST", body: { url: "example.com" } })).status === 401);
    const site = (url) => sp.call("/api/profile", { method: "POST", body: { url } });
    check("no address is refused (400)", (await site("")).status === 400);
    // none of these may be fetched: they are refused before any network call is made
    const blocked = [
      "http://localhost", "http://127.0.0.1", "http://169.254.169.254/latest/meta-data", "http://[::1]/", "http://10.0.0.5",
      "http://192.168.1.1", "http://172.16.0.1", "http://0.0.0.0", "http://[::ffff:127.0.0.1]/", "http://intranet",
      "http://app.localhost", "file:///etc/passwd", "ftp://example.com", "http://example.com:8080", "http://user:pass@example.com",
    ];
    for (const url of blocked) {
      const r = await site(url);
      check(`refuses ${url} (400)`, r.status === 400, String(r.status));
    }
    check("a public address is accepted, then needs the AI key (503)", (await site("example.com")).status === 503);
  }

  console.log("\nsign-up limit per address");
  {
    const s = [];
    for (let i = 0; i < 6; i++) s.push((await person("10.0.5.1").call("/api/auth/signup", { method: "POST", body: { email: `limit${i}@example.com`, password: GOOD } })).status);
    check("5 accounts from one address, then 429", s.slice(0, 5).every((x) => x === 200) && s[5] === 429, s.join(","));
  }
}

(async () => {
  console.log("starting a test copy of the app on port " + PORT + " (first start can take a minute)...");
  let child;
  try {
    child = await startServer();
    await run();
    await waitlistChecks();
    await stopServer(child);
    child = await startServer({ EMAIL_CONFIRMATION: "" });
    await noConfirmationChecks();
  } catch (err) {
    failed.push("test run crashed");
    console.log("\nFAIL  " + (err && err.message ? err.message : err) + (err?.cause ? " (" + err.cause.message + ")" : ""));
    console.log("--- last server output ---\n" + serverLog.slice(-2500));
  } finally {
    // stop only the test server we started (and its helper processes), nothing else
    if (child && child.exitCode === null) {
      if (process.platform === "win32") spawn("taskkill", ["/pid", String(child.pid), "/T", "/F"], { stdio: "ignore" });
      else child.kill();
    }
    await sleep(500);
    try {
      fs.rmSync(tmp, { recursive: true, force: true });
    } catch {}
  }
  console.log(`\n${passed} passed, ${failed.length} failed`);
  if (failed.length) {
    console.log("Failed: " + failed.join("; "));
    process.exit(1);
  }
})();
