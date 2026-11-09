import { createRemoteJWKSet, jwtVerify } from "jose";

type AccessSettings = {
  MED_ACCESS_ISSUER?: string;
  MED_ACCESS_AUDIENCE?: string;
  MED_EDITOR_EMAILS?: string;
};

let keySource: { issuer: string; keys: ReturnType<typeof createRemoteJWKSet> } | undefined;

export async function authenticateAccess(request: Request, settings: AccessSettings) {
  const issuer = settings.MED_ACCESS_ISSUER?.trim();
  // One or more Access application audiences (comma-separated), so an application can be
  // replaced without locking editors out.
  const audience = settings.MED_ACCESS_AUDIENCE?.split(",")
    .map((value) => value.trim())
    .filter(Boolean);
  const editors = settings.MED_EDITOR_EMAILS?.split(",").map((email) => email.trim().toLowerCase());
  // Access adds the header on protected paths; on public paths the editor's Access session
  // arrives as the CF_Authorization cookie (scoped to the hostname). Both are verified the same way.
  const assertion =
    request.headers.get("Cf-Access-Jwt-Assertion") ||
    /(?:^|;\s*)CF_Authorization=([^;]+)/.exec(request.headers.get("Cookie") ?? "")?.[1] ||
    null;

  if (
    !issuer ||
    !/^https:\/\/[a-z0-9-]+\.cloudflareaccess\.com$/.test(issuer) ||
    !audience?.length ||
    !editors?.some(Boolean) ||
    !assertion
  )
    return null;

  try {
    if (keySource?.issuer !== issuer) {
      keySource = { issuer, keys: createRemoteJWKSet(new URL("/cdn-cgi/access/certs", issuer)) };
    }
    const { payload } = await jwtVerify(assertion, keySource.keys, {
      issuer,
      audience,
      algorithms: ["RS256"],
      requiredClaims: ["exp", "iat", "sub"],
    });
    const email = typeof payload.email === "string" ? payload.email.trim().toLowerCase() : "";
    if (!email || !editors.includes(email) || !payload.sub) return null;
    return { email, userId: "cloudflare-access:" + payload.sub };
  } catch {
    return null;
  }
}
