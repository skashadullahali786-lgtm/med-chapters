import { eq } from "drizzle-orm";
import { getDb } from "@/db";
import { readers } from "@/db/schema";
import { sessionSecret } from "@/app/viewer";
import { signedInRedirect, upsertReader } from "@/lib/reader-accounts";
import { safeReturnPath } from "@/lib/reader-session";

/**
 * Local development only: signs in a test reader without Google. `?premium=1` makes that test
 * reader Premium for a year so the Premium view can be checked. Not built into production.
 */
export async function GET(req: Request) {
  const url = new URL(req.url);
  const secret = sessionSecret();
  if (
    !import.meta.env.DEV ||
    !secret ||
    !["127.0.0.1", "localhost", "[::1]"].includes(url.hostname)
  )
    return new Response("Not found", { status: 404 });
  const premium = url.searchParams.get("premium") === "1";
  const email = premium ? "premium-reader@local.test" : "reader@local.test";
  const id = await upsertReader(email, premium ? "Premium tester" : "Test reader", "local");
  await getDb()
    .update(readers)
    .set(
      premium
        ? { plan: "premium", premiumUntil: new Date(Date.now() + 365 * 86400000).toISOString() }
        : { plan: "free", premiumUntil: null },
    )
    .where(eq(readers.id, id));
  return signedInRedirect(secret, id, req.url, safeReturnPath(url.searchParams.get("return_to")));
}
