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

function failed(origin: string) {
  return Response.redirect(new URL("/?signin=failed", origin).toString(), 303);
}

/** Google redirects here. The id_token comes straight from Google's token endpoint over TLS. */
export async function GET(req: Request) {
  const url = new URL(req.url);
  const secret = sessionSecret();
  const saved = (await cookies()).get(stateCookie)?.value ?? "";
  const [state, verifier, encodedReturn] = saved.split(".");
  const code = url.searchParams.get("code");
  if (
    !secret ||
    !env.GOOGLE_CLIENT_ID ||
    !env.GOOGLE_CLIENT_SECRET ||
    !code ||
    !state ||
    !verifier ||
    url.searchParams.get("state") !== state
  )
    return failed(url.origin);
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
    if (!response.ok) return failed(url.origin);
    const token = (await response.json()) as { id_token?: string };
    const payload = token.id_token?.split(".")[1];
    if (!payload) return failed(url.origin);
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
      return failed(url.origin);
    const readerId = await upsertReader(claims.email, claims.name ?? "", "google");
    return signedInRedirect(
      secret,
      readerId,
      req.url,
      safeReturnPath(decodeURIComponent(encodedReturn ?? "")),
      [cookieHeader(stateCookie, "", { maxAge: 0, secure: url.protocol === "https:" })],
    );
  } catch {
    return failed(url.origin);
  }
}
