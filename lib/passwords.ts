/*
 * Reader passwords: PBKDF2-SHA256 (100,000 rounds, the Workers maximum) with a random salt per
 * password, stored as "pbkdf2-sha256$<rounds>$<salt>$<hash>". Email codes are 6 digits, stored only
 * as an HMAC so a database copy does not reveal them.
 */

const encoder = new TextEncoder();
const rounds = 100_000;

export const passwordRules = { min: 8, max: 128 };
export const codeMinutes = 15;
export const maxCodeAttempts = 5;
export const maxFailedLogins = 8;
export const lockMinutes = 15;

function base64(bytes: ArrayBuffer | Uint8Array) {
  let text = "";
  for (const byte of new Uint8Array(bytes)) text += String.fromCharCode(byte);
  return btoa(text);
}
function fromBase64(text: string) {
  return Uint8Array.from(atob(text), (char) => char.charCodeAt(0));
}
function sameText(a: string, b: string) {
  if (a.length !== b.length) return false;
  let diff = 0;
  for (let index = 0; index < a.length; index++) diff |= a.charCodeAt(index) ^ b.charCodeAt(index);
  return diff === 0;
}

async function derive(password: string, salt: Uint8Array<ArrayBuffer>, iterations: number) {
  const key = await crypto.subtle.importKey("raw", encoder.encode(password), "PBKDF2", false, [
    "deriveBits",
  ]);
  return base64(
    await crypto.subtle.deriveBits({ name: "PBKDF2", hash: "SHA-256", salt, iterations }, key, 256),
  );
}

export async function hashPassword(password: string) {
  const salt = crypto.getRandomValues(new Uint8Array(16));
  return `pbkdf2-sha256$${rounds}$${base64(salt)}$${await derive(password, salt, rounds)}`;
}

/** Checks a password against a stored hash. With no hash it still does the work, so timing is equal. */
export async function verifyPassword(password: string, stored: string | null | undefined) {
  const match = /^pbkdf2-sha256\$(\d+)\$([A-Za-z0-9+/=]+)\$([A-Za-z0-9+/=]+)$/.exec(stored ?? "");
  if (!match) {
    await derive(password, new Uint8Array(16), rounds);
    return false;
  }
  const iterations = Math.min(Number(match[1]), rounds);
  return sameText(await derive(password, fromBase64(match[2]), iterations), match[3]);
}

export function passwordProblem(password: string) {
  if (password.length < passwordRules.min) return `Use at least ${passwordRules.min} characters.`;
  if (password.length > passwordRules.max) return "That password is too long.";
  if (!/[A-Za-z]/.test(password) || !/\d/.test(password))
    return "Use at least one letter and one number.";
  return null;
}

export function normalEmail(value: string) {
  const email = value.trim().toLowerCase();
  return email.length <= 254 && /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email) ? email : null;
}

export function newCode() {
  return String(crypto.getRandomValues(new Uint32Array(1))[0] % 1_000_000).padStart(6, "0");
}

export async function codeHash(secret: string, email: string, code: string) {
  const key = await crypto.subtle.importKey(
    "raw",
    encoder.encode(secret),
    { name: "HMAC", hash: "SHA-256" },
    false,
    ["sign"],
  );
  return base64(await crypto.subtle.sign("HMAC", key, encoder.encode(`code:${email}:${code}`)));
}

export function sameHash(a: string | null | undefined, b: string) {
  return !!a && sameText(a, b);
}
