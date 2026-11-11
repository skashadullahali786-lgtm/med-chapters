import { env } from "cloudflare:workers";
import { brandName, siteUrl } from "./brand";
import { sendMail } from "./mail";

const quietMinutes = 30;

/**
 * Emails the owner (ALERT_EMAIL) when something breaks. At most one email per kind of problem
 * every 30 minutes, so a burst of errors does not flood the inbox.
 */
export async function alertOwner(kind: string, detail: string) {
  const to = env.ALERT_EMAIL?.trim();
  if (!to || !env.DB) return false;
  const id = "system:~alert:" + kind.slice(0, 60);
  const row = await env.DB.prepare("SELECT data FROM progress WHERE id = ?")
    .bind(id)
    .first<{ data: string }>();
  const last = row ? Number(JSON.parse(row.data).at) : 0;
  if (Date.now() - last < quietMinutes * 60_000) return false;
  await env.DB.prepare(
    "INSERT INTO progress (id, owner, slug, data) VALUES (?, 'system', '~alert', ?) ON CONFLICT(id) DO UPDATE SET data = excluded.data",
  )
    .bind(id, JSON.stringify({ at: Date.now(), detail: detail.slice(0, 500) }))
    .run();
  return sendMail(
    to,
    `[${brandName}] ${kind}`,
    [
      `Something went wrong on ${siteUrl}:`,
      "",
      detail,
      "",
      `Time: ${new Date().toLocaleString("en-IN", { timeZone: "Asia/Kolkata" })} (India)`,
      `Further alerts of this kind are paused for ${quietMinutes} minutes.`,
      "Cloudflare dashboard → Workers & Pages → med-chapters → Logs shows the details.",
    ].join("\n"),
  );
}
