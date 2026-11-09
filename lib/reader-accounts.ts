import { eq } from "drizzle-orm";
import { getDb } from "@/db";
import { readers } from "@/db/schema";
import { cookieHeader, readerCookie, sessionDays, signSession } from "./reader-session";

/** Finds or creates the reader for a verified email and returns their id. */
export async function upsertReader(email: string, name: string, provider: string) {
  const db = getDb();
  const now = new Date().toISOString();
  const normalized = email.trim().toLowerCase();
  const existing = (await db.select().from(readers).where(eq(readers.email, normalized)))[0];
  if (existing) {
    await db
      .update(readers)
      .set({ lastSeenAt: now, name: existing.name || name.slice(0, 120) })
      .where(eq(readers.id, existing.id));
    return existing.id;
  }
  const id = crypto.randomUUID();
  await db.insert(readers).values({
    id,
    email: normalized,
    name: name.slice(0, 120),
    provider,
    plan: "free",
    createdAt: now,
    lastSeenAt: now,
  });
  return id;
}

export async function signedInRedirect(
  secret: string,
  readerId: string,
  requestUrl: string,
  returnTo: string,
  extraCookies: string[] = [],
) {
  const url = new URL(requestUrl);
  const headers = new Headers({ Location: new URL(returnTo, url.origin).toString() });
  headers.set("Cache-Control", "private, no-store");
  headers.append(
    "Set-Cookie",
    cookieHeader(readerCookie, await signSession(secret, readerId), {
      maxAge: sessionDays * 86400,
      secure: url.protocol === "https:",
    }),
  );
  for (const cookie of extraCookies) headers.append("Set-Cookie", cookie);
  return new Response(null, { status: 303, headers });
}
