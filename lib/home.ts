import type { Article } from "./content";

export type HomeData = {
  chapters: number;
  questions: number;
  latest: { slug: string; title: string; subject: string; summary: string; questions: number }[];
  sample?: {
    slug: string;
    chapter: string;
    case?: string;
    question: string;
    options: string[];
    answer: number;
    explanation: string;
    takeaway: string;
  };
};

/** Home page summary. The sample question is a deliberate free preview of one chapter. */
export function homeData(library: Article[]): HomeData {
  const sorted = [...library].sort((a, b) =>
    String(b.reviewedAt ?? "").localeCompare(String(a.reviewedAt ?? "")),
  );
  const source = sorted.find((article) => article.mcqs.length);
  const question = source?.mcqs[0];
  return {
    chapters: library.length,
    questions: library.reduce((sum, article) => sum + article.mcqs.length, 0),
    latest: sorted.slice(0, 6).map((article) => ({
      slug: article.slug,
      title: article.title,
      subject: article.subject,
      summary: article.summary,
      questions: article.mcqs.length,
    })),
    sample:
      source && question
        ? {
            slug: source.slug,
            chapter: source.title,
            case: question.case,
            question: question.question,
            options: question.options,
            answer: question.answer,
            explanation: question.explanations[question.answer],
            takeaway: question.takeaway,
          }
        : undefined,
  };
}
