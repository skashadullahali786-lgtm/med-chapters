import { eq } from "drizzle-orm";
import { getDb } from "@/db";
import { attempts, mistakes } from "@/db/schema";
import type { Article } from "./content";
import { questionId, type TestMode } from "./mock-test";
import { allRecords, questionKey, readRecord } from "./reader-records";

export type TestResult = {
  at: string;
  mode: TestMode;
  subject: string;
  total: number;
  correct: number;
  wrong: number;
  /** NEET-PG style: +4 correct, −1 wrong. */
  marks: number;
  percent: number;
  seconds: number;
};
export type TestHistory = { results: TestResult[] };

/** Questions for a custom test: the reader's current wrong answers, or ones never attempted. */
export async function customPool(
  owner: string,
  library: Article[],
  mode: TestMode,
): Promise<{ only?: Set<string>; skip?: Set<string> }> {
  if (mode === "mistakes") {
    const rows = await getDb()
      .select({ slug: mistakes.slug, data: mistakes.data })
      .from(mistakes)
      .where(eq(mistakes.owner, owner));
    const only = new Set<string>();
    for (const row of rows) {
      const text = (JSON.parse(row.data) as { question: { question: string } }).question.question;
      const article = library.find((item) => item.slug === row.slug);
      const index = article?.mcqs.findIndex((q) => q.question === text) ?? -1;
      if (index >= 0) only.add(questionId(row.slug, index));
    }
    return { only };
  }
  if (mode === "flagged") return { only: new Set(await flaggedQuestions(owner)) };
  if (mode === "new") {
    const tried = new Set(
      (
        await getDb()
          .select({ key: attempts.questionKey })
          .from(attempts)
          .where(eq(attempts.owner, owner))
      ).map((row) => row.key),
    );
    const skip = new Set<string>();
    for (const article of library)
      for (const [index, question] of article.mcqs.entries())
        if (tried.has(await questionKey(question))) skip.add(questionId(article.slug, index));
    return { skip };
  }
  return {};
}

export async function testHistory(owner: string) {
  return (await readRecord<TestHistory>(owner, "~tests"))?.results ?? [];
}

/**
 * Share of all saved full tests (10+ questions, any reader) scoring below this percentage.
 * Undefined until there are enough tests for the number to mean something.
 */
export async function percentile(percent: number) {
  const scores = (await allRecords<TestHistory>("~tests"))
    .flatMap((record) => record.results)
    .filter((result) => result.total >= 10)
    .map((result) => result.percent);
  if (scores.length < 10) return undefined;
  return Math.round((scores.filter((score) => score < percent).length / scores.length) * 100);
}

/** Question ids ("slug#index") the reader flagged to review later. */
export async function flaggedQuestions(owner: string) {
  return (await readRecord<{ ids: string[] }>(owner, "~flags"))?.ids ?? [];
}
