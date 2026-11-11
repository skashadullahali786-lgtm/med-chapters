import { and, desc, eq } from "drizzle-orm";
import { getDb } from "@/db";
import { grandResults } from "@/db/schema";
export { publicName } from "./mock-test";

/** Leaderboard for one week: higher marks first, then less time. */
export async function leaderboard(week: string, limit = 10) {
  return getDb()
    .select({
      readerId: grandResults.readerId,
      name: grandResults.name,
      marks: grandResults.marks,
      correct: grandResults.correct,
      total: grandResults.total,
      seconds: grandResults.seconds,
    })
    .from(grandResults)
    .where(eq(grandResults.week, week))
    .orderBy(desc(grandResults.marks), grandResults.seconds)
    .limit(limit);
}

/** A reader's rank in a week (1 = top) among everyone who took that week's test. */
export async function rankOf(week: string, readerId: string) {
  const db = getDb();
  const mine = (
    await db
      .select()
      .from(grandResults)
      .where(and(eq(grandResults.week, week), eq(grandResults.readerId, readerId)))
  )[0];
  if (!mine) return null;
  const all = await db
    .select({ marks: grandResults.marks, seconds: grandResults.seconds })
    .from(grandResults)
    .where(eq(grandResults.week, week));
  const ahead = all.filter(
    (row) => row.marks > mine.marks || (row.marks === mine.marks && row.seconds < mine.seconds),
  ).length;
  const below = all.filter((row) => row.marks < mine.marks).length;
  return {
    rank: ahead + 1,
    takers: all.length,
    percentile: all.length > 1 ? Math.round((below / (all.length - 1)) * 100) : 100,
    result: mine,
  };
}
