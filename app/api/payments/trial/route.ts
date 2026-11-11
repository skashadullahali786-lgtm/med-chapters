import { and, eq, isNull } from "drizzle-orm";
import { getDb } from "@/db";
import { payments, readerSettings, readers } from "@/db/schema";
import { getViewer } from "@/app/viewer";
import { settingsFor } from "@/lib/reader-settings";
import { trialDays } from "@/lib/pricing";

/** Starts the one-time free Premium trial for a reader who has never had Premium. */
export async function POST(req: Request) {
  if (req.headers.get("origin") !== new URL(req.url).origin)
    return Response.json({ error: "Invalid origin" }, { status: 403 });
  const days = trialDays();
  if (!days) return Response.json({ error: "Free trials are not available." }, { status: 400 });
  const viewer = await getViewer();
  if (viewer.kind !== "reader" || !viewer.id)
    return Response.json({ error: "Sign in to start your trial." }, { status: 401 });
  const readerId = viewer.id.replace(/^reader:/, "");
  const db = getDb();
  const reader = (await db.select().from(readers).where(eq(readers.id, readerId)))[0];
  const settings = await settingsFor(readerId);
  const bought = await db
    .select({ id: payments.id })
    .from(payments)
    .where(eq(payments.readerId, readerId));
  if (!reader || settings.trialUsedAt || reader.premiumUntil || bought.some(() => true))
    return Response.json({ error: "The free trial is for new readers only." }, { status: 400 });
  const now = new Date();
  const premiumUntil = new Date(now.getTime() + days * 86_400_000).toISOString();
  // Claim the trial first so two quick taps cannot start it twice.
  const claimed = await db
    .update(readerSettings)
    .set({ trialUsedAt: now.toISOString(), updatedAt: now.toISOString() })
    .where(and(eq(readerSettings.readerId, readerId), isNull(readerSettings.trialUsedAt)))
    .returning({ at: readerSettings.trialUsedAt });
  if (!claimed.length) return Response.json({ error: "Please try again." }, { status: 409 });
  await db.update(readers).set({ plan: "premium", premiumUntil }).where(eq(readers.id, readerId));
  return Response.json({ ok: true, premiumUntil, days });
}
