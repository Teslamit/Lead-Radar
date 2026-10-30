// Automated tests: npm test
// Starts its OWN copy of the app on port 3100 with a throwaway database and no Apify, Gemini,
// Dodo or email keys, so it costs nothing, uses the 5 fake leads, and never touches real data.
// It checks sign-up, email confirmation, search limits, the background jobs and their refunds,
// samples, sign-in throttling, password reset, the payment webhook, account deletion and headers.
const { spawn } = require("child_process");
const fs = require("fs");
const os = require("os");
const path = require("path");
const crypto = require("crypto");
const { DatabaseSync } = require("node:sqlite");
const { Webhook } = require("standardwebhooks");

const root = path.join(__dirname, "..");
const PORT = 3100;
const BASE = `http://localhost:${PORT}`;
const tmp = fs.mkdtempSync(path.join(os.tmpdir(), "lead-radar-test-"));
const DB_PATH = path.join(tmp, "test.db");
const WEBHOOK_SECRET = "whsec_" + Buffer.from("lead-radar-test-secret-0123456789").toString("base64");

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

async function startServer() {
  const env = {
    ...process.env,
    PORT: String(PORT),
    DB_PATH,
    NEXT_DIST_DIR: ".next-test",
    // empty (not missing) so .env.local can't switch the real keys back on
    APIFY_TOKEN: "",
    GEMINI_API_KEY: "",
    RESEND_API_KEY: "",
    DODO_PAYMENTS_API_KEY: "",
    REQUIRE_EMAIL_VERIFICATION: "true",
    DODO_PAYMENTS_WEBHOOK_KEY: WEBHOOK_SECRET,
    DODO_PRODUCT_STARTER: "pdt_test_starter",
    DODO_PRODUCT_PRO: "pdt_test_pro",
    APP_URL: BASE,
    SAMPLE_DAILY_CAP: "100",
    NODE_ENV: "development",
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
    const r = await search(a);
    check("unconfirmed account cannot search", r.status === 403 && r.json?.needsVerification === true);
    const me = await a.call("/api/me");
    check("/api/me says confirmation is needed", me.json?.needsVerification === true);
    await sleep(500);
    const link = logLink("Email verification", emailA);
    check("a confirm link was sent", !!link);
    if (link) {
      const url = new URL(link);
      const v = await a.call(url.pathname + url.search);
      check("the link confirms the email and redirects", v.status >= 300 && v.status < 400 && /verified=1/.test(v.location || ""));
      const again = await a.call(url.pathname + url.search);
      check("the link works only once", /verified=0/.test(again.location || ""));
    }
    check("/api/me now shows confirmed", (await a.call("/api/me")).json?.needsVerification === false);
  }

  console.log("\nsearch, jobs and limits (fake leads)");
  let firstJob = null;
  {
    const r = await search(a);
    check("a search starts at once (202 with a job id)", r.status === 202 && /^[0-9a-f]{32}$/.test(r.json?.jobId || ""));
    firstJob = r.json?.jobId;
    const job = firstJob && (await waitForJob(a, firstJob));
    check("the job finishes with 5 leads", job?.status === "done" && job.result?.leads?.length === 5, JSON.stringify(job)?.slice(0, 160));
    check("leads are marked as sample data", job?.result?.sample === true);
    check("one search was used (4 left)", job?.result?.left === 4);
    const scores = job?.result?.leads?.map((l) => l.score) ?? [];
    check("leads are sorted best first", scores.every((s, i) => i === 0 || scores[i - 1] >= s));

    const b = person("10.0.0.4");
    await b.call("/api/auth/signup", { method: "POST", body: { email: "b@example.com", password: GOOD } });
    check("another person cannot read the job", (await b.call(`/api/jobs/${firstJob}`)).status === 404);
    check("a signed-out visitor cannot read the job", (await person("10.0.0.5").call(`/api/jobs/${firstJob}`)).status === 404);
    check("a made-up job id is refused", (await a.call("/api/jobs/not-a-job")).status === 404);

    for (let i = 0; i < 4; i++) await search(a); // uses 4 more: 5 of 5
    const sixth = await search(a);
    check("the 6th free search is refused (402)", sixth.status === 402 && sixth.json?.limitReached === true);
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
    const visitor = person("10.0.1.1");
    check("a visitor needs a valid email", (await sample(visitor, { email: "nope" })).status === 400);
    const v1 = await sample(visitor, { email: "visitor@example.com" });
    check("a visitor's first sample starts", v1.status === 202);
    const vj = v1.json?.jobId && (await waitForJob(visitor, v1.json.jobId));
    check("a sample shows exactly one lead", vj?.status === "done" && !!vj.result?.lead && vj.result.triesLeft === 1);
    const v2 = await sample(visitor, { email: "visitor@example.com" });
    check("a visitor's second sample starts", v2.status === 202);
    const v3 = await sample(visitor, { email: "visitor@example.com" });
    check("a visitor's third sample is refused", v3.status === 403 && v3.json?.limitReached === true);

    const s1 = await sample(a);
    check("a signed-in free user needs no email", s1.status === 202);
    await sample(a);
    const s3 = await sample(a);
    check("a free account gets 2 samples a month", s3.status === 403);
    check("/api/me reports 0 samples left", (await a.call("/api/me")).json?.sampleLeft === 0);
  }

  console.log("\nsign-in throttle");
  {
    const t = person("10.0.2.1");
    await t.call("/api/auth/signup", { method: "POST", body: { email: "t@example.com", password: GOOD } });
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

  console.log("\npayment webhook");
  const w = person("10.0.4.1");
  const wEmail = "w@example.com";
  await w.call("/api/auth/signup", { method: "POST", body: { email: wEmail, password: GOOD } });
  await sleep(800);
const wLink = logLink("Email verification", wEmail);
  if (wLink) await w.call(new URL(wLink).pathname + new URL(wLink).search);
  {
    const db = new DatabaseSync(DB_PATH);
    const wid = db.prepare("SELECT id FROM users WHERE email = ?").get(wEmail).id;
    db.close();
    let n = 0;
    const send = async (type, data, { ts = new Date(), id, secret = WEBHOOK_SECRET } = {}) => {
      const msgId = id ?? `msg_${++n}_${Date.now()}`;
      const body = JSON.stringify({ type, timestamp: ts.toISOString(), data });
      const res = await fetch(BASE + "/api/webhooks/dodo", {
        method: "POST",
        headers: {
          "content-type": "application/json",
          "webhook-id": msgId,
          "webhook-timestamp": String(Math.floor(ts.getTime() / 1000)),
          "webhook-signature": new Webhook(secret).sign(msgId, ts, body),
        },
        body,
      });
      return { status: res.status, id: msgId };
    };
    const sub = (extra = {}) => ({ subscription_id: "sub_T", product_id: "pdt_test_pro", metadata: { user_id: String(wid) }, customer: { email: wEmail }, ...extra });
    const plan = async () => (await w.call("/api/me")).json?.user?.planId;
    const t0 = new Date(Date.now() - 60000);

    check("a wrongly signed message is refused (401)", (await send("subscription.active", sub(), { secret: "whsec_" + Buffer.from("some-other-secret-0123456789ab").toString("base64") })).status === 401);
    check("and changes nothing", (await plan()) === "free");
    const act = await send("subscription.active", sub(), { ts: t0 });
    check("a signed 'active' message makes the user Pro", act.status === 200 && (await plan()) === "pro");
    check("Pro has 250 searches", (await w.call("/api/me")).json?.left === 250);
    await send("subscription.active", sub({ product_id: "pdt_test_starter" }), { id: act.id, ts: t0 });
    check("the same message twice is ignored", (await plan()) === "pro");
    await send("subscription.cancelled", sub(), { ts: new Date(t0.getTime() - 30000) });
    check("an older cancel message is ignored", (await plan()) === "pro");
    await send("subscription.cancelled", sub({ subscription_id: "sub_OTHER" }), { ts: new Date(t0.getTime() + 10000) });
    check("another subscription's cancel is ignored", (await plan()) === "pro");
    await send("subscription.plan_changed", sub({ product_id: "pdt_unknown" }), { ts: new Date(t0.getTime() + 20000) });
    check("an unknown product is ignored", (await plan()) === "pro");

    console.log("\naccount deletion");
    check("a wrong password is refused", (await w.call("/api/account/delete", { method: "POST", body: { password: "nope nope nope" } })).status === 401);
    const blocked = await w.call("/api/account/delete", { method: "POST", body: { password: GOOD } });
    check("a paid plan must be cancelled first (409)", blocked.status === 409);

    await send("subscription.cancelled", sub(), { ts: new Date(t0.getTime() + 40000) });
    check("a newer cancel puts the user back on Free", (await plan()) === "free");
    check("deleting needs the right password", (await w.call("/api/account/delete", { method: "POST", body: { password: "nope nope nope" } })).status === 401);
    const del = await w.call("/api/account/delete", { method: "POST", body: { password: GOOD } });
    check("a free account can be deleted", del.status === 200);
    check("they are signed out", (await w.call("/api/me")).json?.user === null);
    check("they can no longer sign in", (await person("10.0.4.2").call("/api/auth/login", { method: "POST", body: { email: wEmail, password: GOOD } })).status === 401);
    const db2 = new DatabaseSync(DB_PATH);
    check("their data is gone from the database", db2.prepare("SELECT COUNT(*) AS c FROM users WHERE email = ?").get(wEmail).c === 0);
    db2.close();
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
  } catch (err) {
    failed.push("test run crashed");
    console.log("\nFAIL  " + (err && err.message ? err.message : err));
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
