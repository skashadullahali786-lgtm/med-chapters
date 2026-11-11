import { env } from "cloudflare:workers";
import { getChatGPTUser } from "@/app/chatgpt-auth";
import { alertOwner } from "@/lib/alerts";

/** Editors only: send one test alert to ALERT_EMAIL (at most one every 30 minutes). */
export async function POST(req: Request) {
  const editor = await getChatGPTUser();
  if (!editor) return new Response("Unauthorized", { status: 401 });
  if (req.headers.get("origin") !== new URL(req.url).origin)
    return new Response("Forbidden", { status: 403 });
  if (!env.ALERT_EMAIL?.trim())
    return Response.json({ error: "ALERT_EMAIL is not set in Cloudflare yet." }, { status: 400 });
  const sent = await alertOwner(
    "Test alert",
    `This is a test sent from Manage → Dashboard by ${editor.email || "an editor"}. If you can read this, error alerts work.`,
  );
  return Response.json(
    sent
      ? { ok: true, message: "Test alert sent. Check the inbox (and spam) of ALERT_EMAIL." }
      : {
          ok: false,
          message:
            "Not sent: a test alert went out in the last 30 minutes, or email is not set up.",
        },
    { headers: { "Cache-Control": "private, no-store" } },
  );
}
