import type { Article } from "./content";
import { dailyQuestion, type DailyQuestion } from "./daily";

export type HomeData = {
  chapters: number;
  questions: number;
  subjects: { name: string; chapters: number; questions: number; slugs: string[] }[];
  latest: {
    slug: string;
    title: string;
    subject: string;
    summary: string;
    questions: number;
    reviewedAt?: string;
  }[];
  /** Answers given on the site in the last 7 days (shown once it is a meaningful number). */
  weeklyAnswers?: number;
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
  const subjects = new Map<string, HomeData["subjects"][number]>();
  for (const article of library) {
    const subject = subjects.get(article.subject) ?? {
      name: article.subject,
      chapters: 0,
      questions: 0,
      slugs: [],
    };
    subject.chapters++;
    subject.questions += article.mcqs.length;
    subject.slugs.push(article.slug);
    subjects.set(article.subject, subject);
  }
  return {
    chapters: library.length,
    questions: library.reduce((sum, article) => sum + article.mcqs.length, 0),
    subjects: [...subjects.values()],
    latest: sorted.slice(0, 6).map((article) => ({
      slug: article.slug,
      title: article.title,
      subject: article.subject,
      summary: article.summary,
      questions: article.mcqs.length,
      reviewedAt: article.reviewedAt,
    })),
    daily: dailyQuestion(library),
  };
}
