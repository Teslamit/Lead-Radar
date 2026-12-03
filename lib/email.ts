// Sends account emails. Uses Resend's REST API when RESEND_API_KEY is set. In development
// with no key, the message is printed to the server log instead, so every flow can be tried
// locally. In production with no key it throws, so a missing setup is never silent.
async function sendEmail(to: string, subject: string, text: string, devLine: string) {
  const key = process.env.RESEND_API_KEY;
  if (!key) {
    if (process.env.NODE_ENV !== "production") {
      console.log(devLine);
      return;
    }
    throw new Error("RESEND_API_KEY is not set; cannot send emails.");
  }

  const res = await fetch("https://api.resend.com/emails", {
    method: "POST",
    headers: { "Content-Type": "application/json", Authorization: `Bearer ${key}` },
    body: JSON.stringify({ from: process.env.EMAIL_FROM || "Lead Radar <onboarding@resend.dev>", to, subject, text }),
    signal: AbortSignal.timeout(15_000),
  });
  if (!res.ok) throw new Error(`Email provider failed (${res.status}).`);
}

export function sendResetEmail(to: string, link: string) {
  return sendEmail(
    to,
    "Reset your Lead Radar password",
    `Someone asked to reset the password for this Lead Radar account.\n\nChoose a new password here (the link works once, for 1 hour):\n${link}\n\nIf this wasn't you, you can ignore this email.`,
    `[dev] Password reset link for ${to}: ${link}`
  );
}

export function sendVerificationEmail(to: string, link: string) {
  return sendEmail(
    to,
    "Confirm your email for Lead Radar",
    `Welcome to Lead Radar. Please confirm this email address to start searching (the link works for 24 hours):\n${link}\n\nIf you didn't create an account, you can ignore this email.`,
    `[dev] Email verification link for ${to}: ${link}`
  );
}

// One email a day at most, listing the saved leads that are due a follow-up.
export function sendReminderEmail(to: string, names: string[], link: string) {
  const list = names.map((n) => `- ${n}`).join("\n");
  return sendEmail(
    to,
    names.length === 1 ? `Time to follow up with ${names[0]}` : `${names.length} leads to follow up today`,
    `You marked these leads as contacted and haven't marked a reply yet:\n\n${list}\n\nA follow-up draft is ready for each one in your dashboard:\n${link}\n\nYou can turn off these emails under Account settings in your dashboard.`,
    `[dev] Follow-up reminder for ${to}: ${names.join(", ")}`
  );
}
