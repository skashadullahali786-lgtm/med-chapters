import { getChatGPTUser } from "@/app/chatgpt-auth";
import { safeReturnPath } from "@/lib/reader-session";

/**
 * Editor entry. In production only this path is protected by Cloudflare Access, so visiting it
 * signs the editor in; the Access cookie then identifies them on every page. Locally it hands
 * over to the mock sign-in.
 */
export async function GET(req: Request) {
  const url = new URL(req.url);
  const returnTo = safeReturnPath(url.searchParams.get("return_to") || "/?view=admin");
  if (await getChatGPTUser())
    return Response.redirect(new URL(returnTo, url.origin).toString(), 303);
  if (import.meta.env.DEV)
    return Response.redirect(
      new URL(
        "/signin-with-chatgpt?return_to=" + encodeURIComponent(returnTo),
        url.origin,
      ).toString(),
      303,
    );
  return new Response("This account is not an editor of Med Chapters.", {
    status: 403,
    headers: { "Cache-Control": "private, no-store" },
  });
}
