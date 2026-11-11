import { gte } from "drizzle-orm";
import { getDb } from "@/db";
import {
  attempts,
  chapterReads,
  grandResults,
  payments,
  readerSettings,
  readers,
} from "@/db/schema";
import { getChatGPTUser } from "@/app/chatgpt-auth";
import { publishedLibrary } from "@/lib/server-article";
import { grandWeek } from "@/lib/mock-test";

const dayMs = 86_400_000;
const monthKey = (iso: string) =>
  new Date(Date.parse(iso) + 5.5 * 3_600_000).toISOString().slice(0, 7);

/** Editors only: the numbers for the owner dashboard. */
export async function GET() {
  if (!(await getChatGPTUser())) return new Response("Unauthorized", { status: 401 });
  const db = getDb();
  const now = Date.now();
  const since30 = new Date(now - 30 * dayMs).toISOString().slice(0, 10);
  const [everyone, paid, settings, reads, tries, library, grand] = await Promise.all([
    db
      .select({
        createdAt: readers.createdAt,
        provider: readers.provider,
        plan: readers.plan,
        premiumUntil: readers.premiumUntil,
        id: readers.id,
      })
      .from(readers),
    db.select().from(payments),
    db
      .select({ readerId: readerSettings.readerId, trialUsedAt: readerSettings.trialUsedAt })
      .from(readerSettings),
    db.select().from(chapterReads).where(gte(chapterReads.day, since30)),
    db
      .select({ slug: attempts.slug, index: attempts.questionIndex, correct: attempts.correct })
      .from(attempts),
    publishedLibrary(),
    db.select({ week: grandResults.week }).from(grandResults),
  ]);

  // Readers and sign-ups per week (last 8 weeks, oldest first).
  const weeks = Array.from({ length: 8 }, (_, i) => {
    const end = now - (7 - i) * 7 * dayMs;
    const start = end - 7 * dayMs;
    return {
      label: new Date(end).toLocaleDateString("en-IN", {
        timeZone: "Asia/Kolkata",
        day: "numeric",
        month: "short",
      }),
      count: everyone.filter(
        (r) => Date.parse(r.createdAt) > start && Date.parse(r.createdAt) <= end,
      ).length,
    };
  });
  const active = everyone.filter(
    (r) => r.plan === "premium" && r.premiumUntil && Date.parse(r.premiumUntil) > now,
  );
  const payers = new Set(paid.filter((p) => p.status === "paid").map((p) => p.readerId));
  const trials = new Set(settings.filter((s) => s.trialUsedAt).map((s) => s.readerId));
  const providers: Record<string, number> = {};
  for (const r of everyone) providers[r.provider] = (providers[r.provider] ?? 0) + 1;

  const thisMonth = monthKey(new Date(now).toISOString());
  const lastMonth = monthKey(new Date(now - 31 * dayMs).toISOString().slice(0, 8) + "15T00:00:00Z");
  const money = (month?: string) =>
    paid
      .filter((p) => p.status === "paid" && (!month || monthKey(p.paidAt ?? p.createdAt) === month))
      .reduce((sum, p) => sum + p.amount, 0) / 100;
  const coupons: Record<string, number> = {};
  for (const p of paid)
    if (p.status === "paid" && p.coupon) coupons[p.coupon] = (coupons[p.coupon] ?? 0) + 1;

  // Chapters: views, how far readers got, and how many reached the end (last 30 days).
  const bySlug = new Map(library.map((a) => [a.slug, a]));
  const chapterStats = new Map<
    string,
    { views: number; depthSum: number; depthCount: number; finished: number }
  >();
  for (const row of reads) {
    const stat = chapterStats.get(row.slug) ?? {
      views: 0,
      depthSum: 0,
      depthCount: 0,
      finished: 0,
    };
    stat.views += row.views;
    stat.depthSum += row.depthSum;
    stat.depthCount += row.depthCount;
    stat.finished += row.finished;
    chapterStats.set(row.slug, stat);
  }
  const chapters = [...chapterStats]
    .filter(([slug]) => bySlug.has(slug))
    .map(([slug, stat]) => ({
      slug,
      title: bySlug.get(slug)!.title,
      views: stat.views,
      depth: stat.depthCount ? Math.round(stat.depthSum / stat.depthCount) : null,
      finished: stat.depthCount ? Math.round((stat.finished / stat.depthCount) * 100) : null,
    }))
    .sort((a, b) => b.views - a.views);

  // Questions most often answered wrongly (at least 5 answers).
  const questionStats = new Map<
    string,
    { slug: string; index: number; total: number; right: number }
  >();
  for (const t of tries) {
    const key = t.slug + "#" + t.index;
    const stat = questionStats.get(key) ?? { slug: t.slug, index: t.index, total: 0, right: 0 };
    stat.total++;
    if (t.correct) stat.right++;
    questionStats.set(key, stat);
  }
  const weakQuestions = [...questionStats.values()]
    .filter((q) => q.total >= 5 && bySlug.get(q.slug)?.mcqs[q.index])
    .map((q) => ({
      slug: q.slug,
      chapter: bySlug.get(q.slug)!.title,
      question: bySlug.get(q.slug)!.mcqs[q.index].question.slice(0, 160),
      answers: q.total,
      percent: Math.round((q.right / q.total) * 100),
    }))
    .sort((a, b) => a.percent - b.percent)
    .slice(0, 10);

  return Response.json(
    {
      readers: {
        total: everyone.length,
        new7: everyone.filter((r) => Date.parse(r.createdAt) > now - 7 * dayMs).length,
        new30: everyone.filter((r) => Date.parse(r.createdAt) > now - 30 * dayMs).length,
        providers,
        weeks,
      },
      premium: {
        active: active.length,
        paying: active.filter((r) => payers.has(r.id)).length,
        onTrial: active.filter((r) => trials.has(r.id) && !payers.has(r.id)).length,
        trialsStarted: trials.size,
      },
      revenue: {
        thisMonth: money(thisMonth),
        lastMonth: money(lastMonth),
        total: money(),
        paymentsThisMonth: paid.filter(
          (p) => p.status === "paid" && monthKey(p.paidAt ?? p.createdAt) === thisMonth,
        ).length,
        refunded: paid.filter((p) => p.status === "refunded").length,
        coupons,
      },
      grandTakers: grand.filter((g) => g.week === grandWeek()).length,
      chapters: chapters.slice(0, 15),
      leastFinished: chapters
        .filter((c) => c.finished !== null && c.views >= 3)
        .sort((a, b) => a.finished! - b.finished!)
        .slice(0, 5),
      weakQuestions,
    },
    { headers: { "Cache-Control": "private, no-store" } },
  );
}
