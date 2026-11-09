import type { Article } from "./content";
import { dailyQuestion, type DailyQuestion } from "./daily";

export type HomeData = {
  chapters: number;
  questions: number;
  subjects: { name: string; chapters: number }[];
  latest: { slug: string; title: string; subject: string; summary: string; questions: number }[];
  /** Question of the Day: the same free question for everyone on an Indian calendar day. */
  daily?: DailyQuestion;
  /** Signed-in readers only. */
  reader?: {
    streak: number;
    best: number;
    /** The answer chosen today, if already answered. */
    answeredToday?: number;
    due: { cards: number; missed: number; topics: number };
  };
};

export function homeData(library: Article[]): HomeData {
  const sorted = [...library].sort((a, b) =>
    String(b.reviewedAt ?? "").localeCompare(String(a.reviewedAt ?? "")),
  );
  const counts = new Map<string, number>();
  for (const article of library)
    counts.set(article.subject, (counts.get(article.subject) ?? 0) + 1);
  return {
    chapters: library.length,
    questions: library.reduce((sum, article) => sum + article.mcqs.length, 0),
    subjects: [...counts].map(([name, chapters]) => ({ name, chapters })),
    latest: sorted.slice(0, 6).map((article) => ({
      slug: article.slug,
      title: article.title,
      subject: article.subject,
      summary: article.summary,
      questions: article.mcqs.length,
    })),
    daily: dailyQuestion(library),
  };
}
