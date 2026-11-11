import type { Article } from "./content";
import { gateArticle } from "./gating";
import { hasPremium, type Tier } from "./plans";

export type TestQuestion = Article["mcqs"][number] & {
  slug: string;
  chapter: string;
  subject: string;
  /** Position of the question within its chapter, used to score it on the server. */
  index: number;
};

/** Which questions a test draws from. Custom modes are Premium. */
export const testModes = {
  all: "All questions",
  mistakes: "My wrong answers",
  new: "Questions I haven't tried",
  flagged: "Questions I flagged",
} as const;
export type TestMode = keyof typeof testModes;

export const questionId = (slug: string, index: number) => slug + "#" + index;

export const testSizes = [10, 20, 50, 100] as const;
/** Timed: exam screen, answers at the end. Tutor: answer shown after each question, no clock. */
export const testStyles = { timed: "Timed (exam)", tutor: "Tutor (learn as you go)" } as const;
export type TestStyle = keyof typeof testStyles;
/** The weekly grand test: same questions for everyone that week. */
export const grandSize = 50;
/** Free accounts get a short sampler built only from questions their plan already shows. */
export const freeTestSize = 5;
export const secondsPerQuestion = 60;

/** Seeded so the same test URL always gives the same questions (server and browser agree). */
function random(seed: number) {
  let state = seed >>> 0 || 1;
  return () => {
    state = (state + 0x6d2b79f5) >>> 0;
    let t = state;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export const newSeed = () => Math.floor(Math.random() * 1e9) + 1;

function shuffle<T>(items: T[], seed: number) {
  const next = random(seed);
  const copy = [...items];
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(next() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

/** Picks a random set of questions the tier may see, from one subject or all of them. */
export function buildTest(
  library: Article[],
  tier: Tier,
  options: {
    subject?: string;
    /** Several subjects at once (custom test builder); overrides `subject` when given. */
    subjects?: string[];
    /** One chapter only. */
    chapter?: string;
    count?: number;
    seed?: number;
    only?: Set<string>;
    skip?: Set<string>;
  },
): TestQuestion[] {
  if (tier === "visitor") return [];
  const premium = hasPremium(tier);
  const count = premium
    ? (testSizes.find((size) => size === options.count) ?? testSizes[1])
    : freeTestSize;
  const subjects = options.subjects?.length
    ? new Set(options.subjects)
    : options.subject
      ? new Set([options.subject])
      : null;
  const pool = library
    .filter((article) => !subjects || subjects.has(article.subject))
    .filter((article) => !options.chapter || article.slug === options.chapter)
    .flatMap((article) =>
      (premium ? article.mcqs : gateArticle(article, tier).mcqs).map((question, index) => ({
        ...question,
        slug: article.slug,
        chapter: article.title,
        subject: article.subject,
        index,
      })),
    )
    .filter((question) => {
      const id = questionId(question.slug, question.index);
      return (!options.only || options.only.has(id)) && !options.skip?.has(id);
    });
  return shuffle(pool, options.seed ?? 1).slice(0, count);
}

/** ISO week in India time, e.g. "2026-W46"; the grand test changes every Monday. */
export function grandWeek(now = new Date()) {
  const date = new Date(now.getTime() + 5.5 * 3_600_000);
  const day = (date.getUTCDay() + 6) % 7;
  date.setUTCDate(date.getUTCDate() - day + 3);
  const firstThursday = new Date(Date.UTC(date.getUTCFullYear(), 0, 4));
  const week =
    1 +
    Math.round(
      ((date.getTime() - firstThursday.getTime()) / 86_400_000 -
        3 +
        ((firstThursday.getUTCDay() + 6) % 7)) /
        7,
    );
  return `${date.getUTCFullYear()}-W${String(week).padStart(2, "0")}`;
}

/** A stable number from the week name, so every reader gets the same grand test. */
export function weekSeed(week: string) {
  let hash = 2166136261;
  for (const char of week) hash = Math.imul(hash ^ char.charCodeAt(0), 16777619);
  return hash >>> 0 || 1;
}

/** The grand test: up to 50 questions from the whole bank, the same for everyone that week. */
export function grandTest(library: Article[], week: string): TestQuestion[] {
  const pool = library.flatMap((article) =>
    article.mcqs.map((question, index) => ({
      ...question,
      slug: article.slug,
      chapter: article.title,
      subject: article.subject,
      index,
    })),
  );
  return shuffle(pool, weekSeed(week)).slice(0, grandSize);
}

/** First name and initial only, so the public leaderboard shows no full names or emails. */
export function publicName(name: string) {
  const parts = name
    .trim()
    .replace(/^dr\.?\s+/i, "")
    .split(/\s+/)
    .filter(Boolean);
  if (!parts.length) return "A reader";
  return parts[0] + (parts[1] ? " " + parts[1][0].toUpperCase() + "." : "");
}
