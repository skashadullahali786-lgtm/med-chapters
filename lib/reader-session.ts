/*
 * Signed reader sessions.
 *
 * A reader cookie holds "<readerId>.<expiry>.<signature>", signed with HMAC-SHA256 over the id and
 * expiry. It identifies the reader only; the plan (free/premium) is always read from D1, so a
 * cookie can never grant premium by itself. Editors never use this cookie: they are identified by
 * Cloudflare Access.
 */

export const readerCookie = "mc_reader";
export const stateCookie = "mc_oauth";
export const sessionDays = 30;

const encoder = new TextEncoder();

function base64url(bytes: ArrayBuffer | Uint8Array) {
  let text = "";
  for (const byte of new Uint8Array(bytes)) text += String.fromCharCode(byte);
  return btoa(text).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
}

async function hmac(secret: string, value: string) {
  const key = await crypto.subtle.importKey(
    "raw",
    encoder.encode(secret),
    { name: "HMAC", hash: "SHA-256" },
    false,
    ["sign"],
  );
  return base64url(await crypto.subtle.sign("HMAC", key, encoder.encode(value)));
}

function sameText(a: string, b: string) {
  if (a.length !== b.length) return false;
  let diff = 0;
  for (let index = 0; index < a.length; index++) diff |= a.charCodeAt(index) ^ b.charCodeAt(index);
  return diff === 0;
}

export function usableSecret(secret: string | undefined) {
  return secret && secret.length >= 32 ? secret : null;
}

export async function signSession(secret: string, readerId: string, now = Date.now()) {
  if (!/^[a-z0-9-]{8,64}$/.test(readerId)) throw new Error("Invalid reader id");
  const expires = Math.floor(now / 1000) + sessionDays * 86400;
  const body = `${readerId}.${expires}`;
  return `${body}.${await hmac(secret, "reader:" + body)}`;
}

export async function verifySession(secret: string, value: string | undefined, now = Date.now()) {
  const match = /^([a-z0-9-]{8,64})\.(\d{9,11})\.([A-Za-z0-9_-]{43})$/.exec(value ?? "");
  if (!match) return null;
  const [, readerId, expires] = match;
  if (Number(expires) * 1000 <= now) return null;
  const expected = await hmac(secret, `reader:${readerId}.${expires}`);
  return sameText(expected, match[3]) ? readerId : null;
}

/** Random URL-safe value for OAuth state and PKCE. */
export function randomToken(bytes = 32) {
  return base64url(crypto.getRandomValues(new Uint8Array(bytes)));
}

export async function pkceChallenge(verifier: string) {
  return base64url(await crypto.subtle.digest("SHA-256", encoder.encode(verifier)));
}

/** Only same-site relative paths, never auth routes. */
export function safeReturnPath(value: string | null | undefined) {
  if (!value || !value.startsWith("/") || value.startsWith("//") || value.includes("\\"))
    return "/";
  try {
    const url = new URL(value, "https://local.invalid");
    if (url.origin !== "https://local.invalid" || url.pathname.startsWith("/auth/")) return "/";
    return url.pathname + url.search + url.hash;
  } catch {
    return "/";
  }
}

export function cookieHeader(
  name: string,
  value: string,
  { maxAge, secure }: { maxAge: number; secure: boolean },
) {
  return [
    `${name}=${value}`,
    "Path=/",
    "HttpOnly",
    "SameSite=Lax",
    `Max-Age=${maxAge}`,
    secure ? "Secure" : "",
  ]
    .filter(Boolean)
    .join("; ");
}
