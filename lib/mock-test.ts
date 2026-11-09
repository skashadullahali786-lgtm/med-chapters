import type { Article } from "./content";
import { gateArticle } from "./gating";
import { hasPremium, type Tier } from "./plans";

export type TestQuestion = Article["mcqs"][number] & {
  slug: string;
  chapter: string;
  /** Position of the question within its chapter, used to score it on the server. */
  index: number;
};

/** Which questions a test draws from. Custom modes are Premium. */
export const testModes = {
  all: "All questions",
  mistakes: "My wrong answers",
  new: "Questions I haven't tried",
} as const;
export type TestMode = keyof typeof testModes;

export const questionId = (slug: string, index: number) => slug + "#" + index;

export const testSizes = [10, 20, 50] as const;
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
  const pool = library
    .filter((article) => !options.subject || article.subject === options.subject)
    .flatMap((article) =>
      (premium ? article.mcqs : gateArticle(article, tier).mcqs).map((question, index) => ({
        ...question,
        slug: article.slug,
        chapter: article.title,
        index,
      })),
    )
    .filter((question) => {
      const id = questionId(question.slug, question.index);
      return (!options.only || options.only.has(id)) && !options.skip?.has(id);
    });
  return shuffle(pool, options.seed ?? 1).slice(0, count);
}
