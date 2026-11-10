import type { Article } from "./content";
import { tierLimits, type Tier } from "./plans";

/** What a chapter hides for the current reader. Absent when nothing is hidden. */
export type ChapterLock = {
  tier: Tier;
  sections: number;
  mcqs: number;
  cases: number;
  flashcards: number;
  /** A deliberate teaser: hidden section titles, a short excerpt, and locked question stems. */
  preview?: { headings: string[]; excerpt: string; questions: string[] };
};

const plainText = (line: string) =>
  line
    .replace(/!\[[^\]]*\]\([^)]*\)/g, "")
    .replace(/\[([^\]]*)\]\([^)]*\)/g, "$1")
    .replace(/\[\^?\d+\]|<sup>.*?<\/sup>/g, "")
    .replace(/^\s*(?:[-*+>]|\d+\.|\|)\s*/, "")
    .replace(/[*_`|#]/g, "")
    .trim();
const clip = (text: string, length: number) =>
  text.length <= length ? text : text.slice(0, length).replace(/\s+\S*$/, "") + "…";

export type GatedArticle = Article & { lock?: ChapterLock };

const fenceStart = /^```(flow|tree|diagram|case|algorithm)\b/;

/**
 * Removes what the tier may not see, on the server, so hidden content never reaches the browser.
 * Sections are level-2 headings outside fenced blocks; text before the first one is always shown.
 */
export function gateArticle(original: Article, tier: Tier): GatedArticle {
  // Reviewer identities (editor emails) are private: only editors receive them.
  const article =
    tier === "editor" ? original : { ...original, reviewer: undefined, assignedReviewer: "" };
  const limit = tierLimits[tier];
  if (limit.sections === Infinity && limit.mcqs === Infinity && limit.cases === Infinity)
    return article;

  const kept: string[] = [];
  let sections = 0;
  let hiddenSections = 0;
  let cases = 0;
  let hiddenCases = 0;
  let fence: string | null = null;
  let skippingCase = false;
  let skippingSection = false;
  const hiddenHeadings: string[] = [];
  let excerpt = "";

  for (const line of article.body.split("\n")) {
    if (fence) {
      if (/^```\s*$/.test(line)) {
        fence = null;
        if (skippingCase) {
          skippingCase = false;
          continue;
        }
      }
      if (!skippingCase && !skippingSection) kept.push(line);
      continue;
    }
    if (/^##\s/.test(line)) {
      sections++;
      skippingSection = sections > limit.sections;
      if (skippingSection) {
        hiddenSections++;
        hiddenHeadings.push(plainText(line.replace(/^##\s+/, "")));
      }
    } else if (skippingSection && excerpt.length < 260 && !/^```/.test(line)) {
      const text = plainText(line);
      if (text && !/^#/.test(line)) excerpt += (excerpt ? " " : "") + text;
    }
    const opening = fenceStart.exec(line);
    if (opening) {
      fence = opening[1];
      if (!skippingSection && fence === "case") {
        cases++;
        if (cases > limit.cases) {
          hiddenCases++;
          skippingCase = true;
          continue;
        }
      }
    }
    if (!skippingSection) kept.push(line);
  }

  const mcqs = limit.mcqs === Infinity ? article.mcqs : article.mcqs.slice(0, limit.mcqs);
  const flashcards = tier === "visitor" ? [] : article.flashcards;
  const lock: ChapterLock = {
    tier,
    sections: hiddenSections,
    mcqs: article.mcqs.length - mcqs.length,
    cases: hiddenCases,
    flashcards: (article.flashcards?.length ?? 0) - (flashcards?.length ?? 0),
    preview: {
      headings: hiddenHeadings.filter(Boolean).slice(0, 8),
      excerpt: clip(excerpt, 240),
      questions: article.mcqs
        .slice(mcqs.length, mcqs.length + 2)
        .map((q) => clip(plainText(q.question), 110)),
    },
  };
  const gated: GatedArticle = {
    ...article,
    body: kept
      .join("\n")
      .replace(/\n{3,}/g, "\n\n")
      .trimEnd(),
    mcqs,
    flashcards,
  };
  if (lock.sections || lock.mcqs || lock.cases || lock.flashcards) gated.lock = lock;
  return gated;
}

/** Media ids used by a body, for deciding which private images a reader may load. */
export function mediaIds(body: string) {
  return [...body.matchAll(/\/api\/media\?id=([0-9a-f-]{36})/g)].map((match) => match[1]);
}
