import { and, eq, like, not } from "drizzle-orm";
import { z } from "zod";
import { getDb } from "@/db";
import { attempts, cards, mistakes, progress } from "@/db/schema";
import { getViewer } from "@/app/viewer";

const parts = {
  /** Answers, wrong-answer list, test history, flagged questions and the daily streak. */
  questions: "question bank",
  /** "Done" marks and saved chapters. */
  reading: "reading progress",
  /** Every flashcard becomes new and due today; the cards themselves are kept. */
  flashcards: "flashcard schedule",
} as const;

/**
 * Resets one part of the signed-in reader's own progress. Grand-test results stay, so weekly
 * leaderboards are not changed after the fact; notes are kept (they are deleted one by one).
 */
export async function POST(req: Request) {
  if (req.headers.get("origin") !== new URL(req.url).origin)
    return new Response("Forbidden", { status: 403 });
  const viewer = await getViewer();
  if (!viewer.id) return Response.json({ error: "Sign in required" }, { status: 401 });
  const parsed = z
    .object({ part: z.enum(Object.keys(parts) as [keyof typeof parts, ...(keyof typeof parts)[]]) })
    .safeParse(await req.json().catch(() => null));
  if (!parsed.success) return Response.json({ error: "Choose what to reset." }, { status: 400 });
  const db = getDb();
  const owner = viewer.id;
  const part = parsed.data.part;
  if (part === "questions")
    await db.batch([
      db.delete(attempts).where(eq(attempts.owner, owner)),
      db.delete(mistakes).where(eq(mistakes.owner, owner)),
      db.delete(progress).where(and(eq(progress.owner, owner), eq(progress.slug, "~tests"))),
      db.delete(progress).where(and(eq(progress.owner, owner), eq(progress.slug, "~flags"))),
      db.delete(progress).where(and(eq(progress.owner, owner), eq(progress.slug, "~daily"))),
    ]);
  else if (part === "reading")
    await db.delete(progress).where(and(eq(progress.owner, owner), not(like(progress.slug, "~%"))));
  else
    await db
      .update(cards)
      .set({ dueAt: new Date().toISOString(), intervalDays: 0, reviews: 0, lastReviewedAt: null })
      .where(eq(cards.owner, owner));
  return Response.json(
    { ok: true, reset: parts[part] },
    { headers: { "Cache-Control": "private, no-store" } },
  );
}
