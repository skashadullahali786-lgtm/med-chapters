import type { Article } from "./content";

/** Calendar day in India (YYYY-MM-DD), so the daily question changes at Indian midnight. */
export function istDay(date = new Date()) {
  return new Intl.DateTimeFormat("en-CA", {
    timeZone: "Asia/Kolkata",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(date);
}

export function previousDay(day: string) {
  const date = new Date(day + "T12:00:00Z");
  date.setUTCDate(date.getUTCDate() - 1);
  return date.toISOString().slice(0, 10);
}

function dayNumber(day: string) {
  // FNV-1a: stable spread so consecutive days pick unrelated questions.
  let hash = 2166136261;
  for (const char of day) hash = Math.imul(hash ^ char.charCodeAt(0), 16777619) >>> 0;
  return hash;
}

export type DailyQuestion = {
  day: string;
  slug: string;
  chapter: string;
  subject: string;
  index: number;
  case?: string;
  question: string;
  options: string[];
  answer: number;
  explanation: string;
  takeaway: string;
  image?: string;
};

/** The same question for everyone on a given Indian day, from every published chapter. */
export function dailyQuestion(library: Article[], day = istDay()): DailyQuestion | undefined {
  const pool = [...library]
    .sort((a, b) => a.slug.localeCompare(b.slug))
    .flatMap((article) => article.mcqs.map((question, index) => ({ article, question, index })));
  if (!pool.length) return undefined;
  const { article, question, index } = pool[dayNumber(day) % pool.length];
  return {
    day,
    slug: article.slug,
    chapter: article.title,
    subject: article.subject,
    index,
    case: question.case,
    question: question.question,
    options: question.options,
    answer: question.answer,
    explanation: question.explanations[question.answer],
    takeaway: question.takeaway,
    image: question.image,
  };
}

export type DailyRecord = { days: Record<string, { correct: boolean }>; best?: number };

/** Consecutive days answered, ending today (or yesterday, so a streak survives until midnight). */
export function streak(record: DailyRecord | undefined, today = istDay()) {
  const days = record?.days ?? {};
  let day = days[today] ? today : previousDay(today);
  let count = 0;
  while (days[day]) {
    count++;
    day = previousDay(day);
  }
  return count;
}

/** Citation marks like [2] point at a chapter's reference list, which these views do not show. */
export const withoutCitations = (text: string) =>
  text.replace(/\s*\[\d+(?:\s*[,–-]\s*\d+)*\]/g, "");
