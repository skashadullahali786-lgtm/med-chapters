import { env } from "cloudflare:workers";
import { sessionSecret } from "@/app/viewer";
import {
  cookieHeader,
  pkceChallenge,
  randomToken,
  safeReturnPath,
  stateCookie,
} from "@/lib/reader-session";

/** Starts "Continue with Google" (OAuth 2.0 authorization code flow with PKCE). */
export async function GET(req: Request) {
  const url = new URL(req.url);
  const returnTo = safeReturnPath(url.searchParams.get("return_to"));
  if (!env.GOOGLE_CLIENT_ID || !env.GOOGLE_CLIENT_SECRET || !sessionSecret())
    return Response.redirect(new URL("/signin?signin=unavailable", url.origin).toString(), 303);
  const state = randomToken();
  const verifier = randomToken(48);
  const google = new URL("https://accounts.google.com/o/oauth2/v2/auth");
  google.search = new URLSearchParams({
    client_id: env.GOOGLE_CLIENT_ID,
    redirect_uri: url.origin + "/auth/google/callback",
    response_type: "code",
    scope: "openid email profile",
    state,
    code_challenge: await pkceChallenge(verifier),
    code_challenge_method: "S256",
    prompt: "select_account",
  }).toString();
  const headers = new Headers({ Location: google.toString(), "Cache-Control": "no-store" });
  headers.append(
    "Set-Cookie",
    cookieHeader(stateCookie, [state, verifier, encodeURIComponent(returnTo)].join("."), {
      maxAge: 600,
      secure: url.protocol === "https:",
    }),
  );
  return new Response(null, { status: 303, headers });
}
