import { db } from "./db";

// Failed sign-ins in the last 15 minutes. A sign-in is refused once any rule is
// reached: 5 from one IP for one email, 20 from one IP, or 20 against one email
// (which stops guessing spread over many IPs).
const WINDOW = 15 * 60 * 1000;
const RULES = [
  { where: "email = ? AND ip = ?", max: 5, args: (e: string, ip: string) => [e, ip] },
  { where: "ip = ?", max: 20, args: (_e: string, ip: string) => [ip] },
  { where: "email = ?", max: 20, args: (e: string) => [e] },
];

// Behind a proxy this header is set by the proxy; when exposed directly it can
// be faked, which is why the per-email rule exists too.
export function clientIp(req: Request): string {
  return req.headers.get("x-forwarded-for")?.split(",")[0].trim().slice(0, 64) || "unknown";
}

// Returns how many milliseconds the caller must wait, or 0 if sign-in is allowed.
export async function lockedFor(email: string, ip: string): Promise<number> {
  const since = Date.now() - WINDOW;
  let wait = 0;
  for (const rule of RULES) {
    const args = rule.args(email, ip);
    const { c } = await db.prepare(`SELECT COUNT(*) AS c FROM login_failures WHERE at > ? AND ${rule.where}`).get(since, ...args) as { c: number };
    if (c < rule.max) continue;
    // Allowed again once enough old failures have aged out of the window.
    const row = await db
      .prepare(`SELECT at FROM login_failures WHERE at > ? AND ${rule.where} ORDER BY at ASC LIMIT 1 OFFSET ?`)
      .get(since, ...args, c - rule.max) as { at: number };
    wait = Math.max(wait, row.at + WINDOW - Date.now());
  }
  return Math.max(0, wait);
}

export async function recordFailure(email: string, ip: string) {
  await db.prepare("DELETE FROM login_failures WHERE at <= ?").run(Date.now() - WINDOW);
  await db.prepare("INSERT INTO login_failures (email, ip, at) VALUES (?, ?, ?)").run(email, ip, Date.now());
}

export async function clearFailures(email: string, ip: string) {
  await db.prepare("DELETE FROM login_failures WHERE email = ? AND ip = ?").run(email, ip);
}
