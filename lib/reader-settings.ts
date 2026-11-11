import { env } from "cloudflare:workers";
import { eq } from "drizzle-orm";
import { getDb } from "@/db";
import { readerSettings } from "@/db/schema";
import { usableSecret } from "./reader-session";
import { siteUrl } from "./brand";

export type EmailKind = "daily" | "weekly" | "renewal";
export const emailKinds: Record<EmailKind, string> = {
  daily: "Daily flashcard reminder",
  weekly: "Weekly progress summary",
  renewal: "Premium renewal reminder",
};
const column = { daily: "emailDaily", weekly: "emailWeekly", renewal: "emailRenewal" } as const;

/** The same secret that signs reader sessions (development has a fixed local one). */
export function readerSecret() {
  return (
    usableSecret(env.MED_SESSION_SECRET) ??
    (import.meta.env.DEV ? "local-development-only-reader-session-secret" : null)
  );
}

/** A reader's settings, created with the defaults (all reminders on) on first use. */
export async function settingsFor(readerId: string) {
  const db = getDb();
  const row = (
    await db.select().from(readerSettings).where(eq(readerSettings.readerId, readerId))
  )[0];
  if (row) return row;
  await db
    .insert(readerSettings)
    .values({ readerId, updatedAt: new Date().toISOString() })
    .onConflictDoNothing();
  return (await db.select().from(readerSettings).where(eq(readerSettings.readerId, readerId)))[0]!;
}

export async function setEmail(readerId: string, kind: EmailKind, on: boolean) {
  await settingsFor(readerId);
  await getDb()
    .update(readerSettings)
    .set({ [column[kind]]: on ? 1 : 0, updatedAt: new Date().toISOString() })
    .where(eq(readerSettings.readerId, readerId));
}

/** A short, unambiguous code (no 0/O, 1/I) for referrals, made once per reader. */
export async function referralCodeFor(readerId: string) {
  const settings = await settingsFor(readerId);
  if (settings.referralCode) return settings.referralCode;
  const letters = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
  for (let attempt = 0; attempt < 5; attempt++) {
    const bytes = crypto.getRandomValues(new Uint8Array(6));
    const code = "MC" + Array.from(bytes, (byte) => letters[byte % letters.length]).join("");
    try {
      await getDb()
        .update(readerSettings)
        .set({ referralCode: code, updatedAt: new Date().toISOString() })
        .where(eq(readerSettings.readerId, readerId));
      return code;
    } catch {
      // The code was taken by another reader; try another.
    }
  }
  throw new Error("Could not make a referral code");
}

async function hmac(secret: string, value: string) {
  const key = await crypto.subtle.importKey(
    "raw",
    new TextEncoder().encode(secret),
    { name: "HMAC", hash: "SHA-256" },
    false,
    ["sign"],
  );
  const bytes = new Uint8Array(
    await crypto.subtle.sign("HMAC", key, new TextEncoder().encode(value)),
  );
  return btoa(String.fromCharCode(...bytes.slice(0, 18)))
    .replace(/\+/g, "-")
    .replace(/\//g, "_");
}

/** Signed link that turns off one kind of email without signing in. */
export async function unsubscribeUrl(secret: string, readerId: string, kind: EmailKind) {
  const token = await hmac(secret, `unsubscribe:${readerId}:${kind}`);
  return `${siteUrl}/unsubscribe?r=${encodeURIComponent(readerId)}&k=${kind}&t=${token}`;
}

export async function validUnsubscribe(
  secret: string,
  readerId: string,
  kind: string,
  token: string,
) {
  if (!(kind in emailKinds)) return false;
  const expected = await hmac(secret, `unsubscribe:${readerId}:${kind}`);
  return expected.length === token.length && expected === token;
}
