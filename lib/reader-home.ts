import { and, count, eq, gte, lte } from "drizzle-orm";
import { getDb } from "@/db";
import { attempts, cards, mistakes, progress } from "@/db/schema";
import { istDay, streak, type DailyRecord } from "./daily";
import type { HomeData } from "./home";
import { readRecord } from "./reader-records";

/** Streak and what is due for revision, for the signed-in reader's home page. */
export async function readerHome(
  owner: string,
  daily: HomeData["daily"],
): Promise<HomeData["reader"]> {
  const db = getDb();
  const now = new Date().toISOString();
  const [record, dueCards, missed, topics] = await Promise.all([
    readRecord<DailyRecord & { answers?: Record<string, number> }>(owner, "~daily"),
    db
      .select({ id: cards.id })
      .from(cards)
      .where(and(eq(cards.owner, owner), eq(cards.archived, 0), lte(cards.dueAt, now))),
    db.select({ id: mistakes.id }).from(mistakes).where(eq(mistakes.owner, owner)),
    db
      .select({ slug: progress.slug, data: progress.data })
      .from(progress)
      .where(eq(progress.owner, owner)),
  ]);
  const dueTopics = topics.filter((row) => {
    if (row.slug.startsWith("~")) return false;
    const data = JSON.parse(row.data) as { dueAt?: string };
    return !!data.dueAt && data.dueAt <= now;
  });
  const today = istDay();
  return {
    streak: streak(record, today),
    best: record?.best ?? 0,
    answeredToday: daily && record?.days[today] ? record.answers?.[today] : undefined,
    due: { cards: dueCards.length, missed: missed.length, topics: dueTopics.length },
  };
}

/** Answers given by all readers in the last 7 days, for the home page's trust strip. */
export async function weeklyAnswers() {
  const since = new Date(Date.now() - 7 * 86400000).toISOString();
  const [row] = await getDb()
    .select({ total: count() })
    .from(attempts)
    .where(gte(attempts.createdAt, since));
  return row?.total ?? 0;
}
