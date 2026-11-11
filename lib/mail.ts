import { env } from "cloudflare:workers";

/** Email can be sent once Resend is set up (RESEND_API_KEY and MAIL_FROM). */
export function mailReady() {
  return !!env.RESEND_API_KEY && !!env.MAIL_FROM;
}

/**
 * Sends one plain email through Resend. During local development with no key, the message is
 * written to the server log instead, so sign-up can be tested without sending real email.
 */
export async function sendMail(
  to: string,
  subject: string,
  text: string,
  headers?: Record<string, string>,
) {
  if (!mailReady()) {
    if (import.meta.env.DEV) {
      console.log(`[dev mail] to ${to}: ${subject}\n${text}`);
      return true;
    }
    return false;
  }
  const response = await fetch("https://api.resend.com/emails", {
    method: "POST",
    headers: {
      Authorization: `Bearer ${env.RESEND_API_KEY}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({ from: env.MAIL_FROM, to: [to], subject, text, headers }),
  });
  if (!response.ok) console.error("Email failed:", response.status, await response.text());
  return response.ok;
}
