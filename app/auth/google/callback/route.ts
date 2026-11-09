import { env } from "cloudflare:workers";
import { cookies } from "next/headers";
import { sessionSecret } from "@/app/viewer";
import { signedInRedirect, upsertReader } from "@/lib/reader-accounts";
import { cookieHeader, safeReturnPath, stateCookie } from "@/lib/reader-session";

type GoogleClaims = {
  iss?: string;
  aud?: string;
  exp?: number;
  email?: string;
  email_verified?: boolean;
  name?: string;
};

/** Sends the reader back to the sign-in page with a short, non-secret reason code. */
function failed(origin: string, why: string, detail?: unknown) {
  console.error("Google sign-in failed:", why, detail ?? "");
  const target = new URL("/signin", origin);
  target.searchParams.set("signin", "failed");
  target.searchParams.set("why", why.slice(0, 40));
  return Response.redirect(target.toString(), 303);
}

/** Google redirects here. The id_token comes straight from Google's token endpoint over TLS. */
export async function GET(req: Request) {
  const url = new URL(req.url);
  const secret = sessionSecret();
  const saved = (await cookies()).get(stateCookie)?.value ?? "";
  const [state, verifier, encodedReturn] = saved.split(".");
  const code = url.searchParams.get("code");
  if (url.searchParams.get("error"))
    return failed(url.origin, "google-" + url.searchParams.get("error"));
  if (!secret || !env.GOOGLE_CLIENT_ID || !env.GOOGLE_CLIENT_SECRET)
    return failed(url.origin, "not-configured");
  if (!code || !state || !verifier || url.searchParams.get("state") !== state)
    return failed(url.origin, "state");
  try {
    const response = await fetch("https://oauth2.googleapis.com/token", {
      method: "POST",
      headers: { "Content-Type": "application/x-www-form-urlencoded" },
      body: new URLSearchParams({
        code,
        client_id: env.GOOGLE_CLIENT_ID,
        client_secret: env.GOOGLE_CLIENT_SECRET,
        redirect_uri: url.origin + "/auth/google/callback",
        grant_type: "authorization_code",
        code_verifier: verifier,
      }),
    });
    if (!response.ok) {
      const body = (await response.json().catch(() => ({}))) as { error?: string };
      return failed(url.origin, "token-" + (body.error ?? response.status), body);
    }
    const token = (await response.json()) as { id_token?: string };
    const payload = token.id_token?.split(".")[1];
    if (!payload) return failed(url.origin, "no-id-token");
    const claims = JSON.parse(
      atob(
        payload
          .replace(/-/g, "+")
          .replace(/_/g, "/")
          .padEnd(Math.ceil(payload.length / 4) * 4, "="),
      ),
    ) as GoogleClaims;
    if (
      !["https://accounts.google.com", "accounts.google.com"].includes(claims.iss ?? "") ||
      claims.aud !== env.GOOGLE_CLIENT_ID ||
      !claims.exp ||
      claims.exp * 1000 < Date.now() ||
      claims.email_verified !== true ||
      !claims.email ||
      claims.email.length > 254
    )
      return failed(url.origin, "claims", { iss: claims.iss, verified: claims.email_verified });
    let readerId: string;
    try {
      readerId = await upsertReader(claims.email, claims.name ?? "", "google");
    } catch (error) {
      return failed(url.origin, "account", String(error));
    }
    return signedInRedirect(
      secret,
      readerId,
      req.url,
      safeReturnPath(decodeURIComponent(encodedReturn ?? "")),
      [cookieHeader(stateCookie, "", { maxAge: 0, secure: url.protocol === "https:" })],
    );
  } catch (error) {
    return failed(url.origin, "exception", String(error));
  }
}
