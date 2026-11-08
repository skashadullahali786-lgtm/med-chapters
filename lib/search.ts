import type { Article } from "./content";
const concepts = [
  ["ear infection", "otitis"],
  ["earache", "otalgia"],
  ["heart attack", "myocardial infarction"],
  ["high blood pressure", "hypertension"],
  ["low blood sugar", "hypoglycemia"],
  ["shortness of breath", "dyspnea", "dyspnoea"],
  ["ent", "otorhinolaryngology", "ear nose throat"],
  ["kidney", "renal"],
  ["liver", "hepatic"],
  ["heart", "cardiac"],
  ["nerve", "neural"],
  ["children", "paediatrics", "pediatrics"],
  ["skin", "dermatology"],
];
export const normalize = (value: string) =>
  value
    .toLowerCase()
    .replace(/[^a-z0-9\s]/g, " ")
    .replace(/\s+/g, " ")
    .trim();
export function searchScore(article: Article, query: string) {
  const q = normalize(query);
  if (!q) return 1;
  const title = normalize(article.title + " " + article.topic + " " + article.subtopic);
  const corpus = normalize(
    [title, article.subject, article.system, article.summary, article.body].join(" "),
  );
  const aliases = concepts.find((group) => group.includes(q));
  const alternatives = aliases || [q];
  const match = (text: string, term: string) =>
    aliases ? (" " + text + " ").includes(" " + term + " ") : text.includes(term);
  if (alternatives.some((term) => match(title, term))) return 10;
  if (alternatives.some((term) => match(corpus, term))) return 5;
  const words = q.split(" ");
  return words.every((word) => {
    const group = concepts.find((values) => values.includes(word)) || [word];
    return group.some((term) =>
      word.length <= 3 ? (" " + corpus + " ").includes(" " + term + " ") : corpus.includes(term),
    );
  })
    ? 1
    : 0;
}
export function relatedTopics(article: Article, library: Article[]) {
  const ignored = new Set([
    "the",
    "and",
    "with",
    "from",
    "that",
    "this",
    "of",
    "in",
    "to",
    "a",
    "an",
    "for",
    "anatomy",
    "matters",
    "notes",
  ]);
  const words = new Set(
    normalize(article.title + " " + article.topic + " " + article.system + " " + article.summary)
      .split(" ")
      .filter((word) => word.length > 3 && !ignored.has(word)),
  );
  return library
    .filter((item) => item.slug !== article.slug)
    .map((item) => ({
      article: item,
      score: [...words].filter((word) =>
        normalize(item.title + " " + item.topic + " " + item.system + " " + item.summary)
          .split(" ")
          .includes(word),
      ).length,
    }))
    .filter((item) => item.score > 0)
    .sort((a, b) => b.score - a.score)
    .slice(0, 4)
    .map((item) => item.article);
}
