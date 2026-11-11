import { z } from "zod";
import { articleSchema, type Article } from "./content";
import { parseBlocks, safeImage, tileImages } from "./blocks";
import { parseDiagram } from "./diagram";
import type { ArticleEvidence } from "./article-evidence";
import { algorithmIssues } from "./algorithm";
import { blueprints, detectTopicType } from "./topic-blueprints";

export const articleImportV1 = z.object({
  schemaVersion: z.literal(1),
  article: articleSchema,
});

export function parseArticleImport(text: string): Article {
  const source = text.trim();
  const fencedJson = /^```(?:json)?\s*\n([\s\S]*?)\n```$/i.exec(source);
  const value: unknown = JSON.parse(fencedJson?.[1] ?? source);
  if (value && typeof value === "object" && "schemaVersion" in value) {
    return articleImportV1.parse(value).article;
  }
  return articleSchema.parse(value);
}

export function isJsonArticleImport(text: string) {
  return /^(?:\{|```json\b)/i.test(text.trim()) || /^```\s*\n\s*\{/.test(text.trim());
}

export function articleQualityIssues(article: Article): string[] {
  const issues = new Set<string>();
  const questions = new Set<string>();
  const checkCitations = (text: string, location: string) => {
    for (const match of text.matchAll(/\[(\d+)\](?!\()/g)) {
      const number = Number(match[1]);
      if (number < 1 || number > article.references.length) {
        issues.add(`${location} refers to missing reference [${number}].`);
      }
    }
  };
  checkCitations(article.body, "Chapter");
  checkCitations(article.summary, "Summary");
  article.pearls.forEach((text) => checkCitations(text, "Rapid recall"));
  const normalize = (text: string) => text.trim().replace(/\s+/g, " ").toLowerCase();
  article.mcqs.forEach((question, index) => {
    const label = `Question ${index + 1}`;
    const key = normalize(question.question);
    if (questions.has(key)) issues.add(`${label} repeats an earlier question.`);
    questions.add(key);
    if (new Set(question.options.map(normalize)).size !== 4) {
      issues.add(`${label} has duplicate options.`);
    }
    for (const text of [
      question.question,
      ...question.options,
      ...question.explanations,
      question.clue,
      question.trap,
      question.takeaway,
    ]) {
      checkCitations(text, label);
    }
  });
  const cardFronts = new Set<string>();
  article.flashcards?.forEach((card, index) => {
    const label = `Flashcard ${index + 1}`;
    const key = normalize(card.front);
    if (cardFronts.has(key)) issues.add(`${label} repeats an earlier prompt.`);
    cardFronts.add(key);
    checkCitations(card.front, label);
    checkCitations(card.back, label);
    if ([card.front, card.back].some((text) => text.includes("[citation needed]"))) {
      issues.add(`${label} needs a citation.`);
    }
  });
  for (const block of parseBlocks(article.body)) {
    if (block.kind === "table") {
      const rows = block.text.split("\n").map((row) => row.split("\t"));
      if (
        rows.length < 2 ||
        rows[0].length < 2 ||
        rows.some((row) => row.length !== rows[0].length)
      ) {
        issues.add(
          "A comparison table needs a header and equally sized rows with at least two columns.",
        );
      }
    }
  }
  const placeholders = /\[(?:citation needed|source needed|verify|unverified)\]|\b(?:TODO|TBD)\b/i;
  if (
    [
      article.body,
      article.summary,
      ...article.pearls,
      ...(article.flashcards ?? []).flatMap((card) => [card.front, card.back]),
      ...article.mcqs.flatMap((q) => [
        q.question,
        ...q.options,
        ...q.explanations,
        q.clue,
        q.trap,
        q.takeaway,
      ]),
    ].some((text) => placeholders.test(text))
  ) {
    issues.add("Resolve unsupported claims and citation placeholders before publishing.");
  }
  const sources = new Set<string>();
  article.references.forEach((reference, index) => {
    if (
      /example\.(?:com|org)|verified-source|placeholder|citation needed/i.test(
        reference.url + " " + reference.title,
      )
    ) {
      issues.add(`Reference ${index + 1} contains placeholder metadata.`);
    }
    const key = reference.url.replace(/\/$/, "").toLowerCase();
    if (sources.has(key)) issues.add(`Reference ${index + 1} repeats an earlier source URL.`);
    sources.add(key);
  });
  return [...issues];
}

const normalizedClaim = (text: string) =>
  text
    .replace(/^\s*(?:>\s*)?(?:[-*]|\d+\.)?\s*/, "")
    .replace(/\[\d+\]|\*/g, "")
    .replace(/\s+/g, " ")
    .trim()
    .toLowerCase();
const priorityPattern =
  /\b\d+(?:\.\d+)?\s*(?:mg|mcg|µg|g|kg|mL|IU|units?|mmHg|mmol\/L)\b|\b(?:diagnostic criteria|contraindicat\w*|first.line|treatment algorithm|management algorithm)\b/i;

/**
 * Lines that must carry a [n] citation: numbers with units, doses, cut-offs, criteria and
 * "of choice" / "most common" claims. Definitions, explanations and mechanisms need none.
 */
const citationPattern =
  /\b\d+(?:\.\d+)?\s*(?:mg|mcg|µg|g|kg|mL|L|IU|units?|mmHg|mmol\/L|mEq\/L|mg\/dL|g\/dL|%|°C|\/min|\/µL|cells|weeks?|days?|hours?|months?|years?)\b|\b(?:dose|dosage|diagnostic criteria|criteria|contraindicat\w*|first.line|second.line|drug of choice|treatment of choice|investigation of choice|gold standard|most common|most specific|most sensitive|cut.?off|threshold)\b/i;

export function lineNeedsCitation(line: string) {
  return citationPattern.test(line.replace(/\*/g, "")) && !/\[\d+(?:\s*[,–-]\s*\d+)*\]/.test(line);
}

/** Priority lines outside the body, labelled with the part of the chapter they come from. */
function partClaims(article: Article) {
  const parts: Array<[string, string[]]> = [
    ["Summary", [article.summary]],
    ["Rapid recall", article.pearls],
    ["Flashcards", (article.flashcards ?? []).flatMap((card) => [card.front, card.back])],
    [
      "Practice questions",
      article.mcqs.flatMap((q) => [
        q.case ?? "",
        q.question,
        ...q.options,
        ...q.explanations,
        q.clue,
        q.trap,
        q.takeaway,
      ]),
    ],
  ];
  return parts.flatMap(([section, texts]) =>
    texts
      .flatMap((text) => text.split("\n"))
      .filter((line) => priorityPattern.test(line.replace(/\*/g, "")))
      .map((claim) => ({ claim, section })),
  );
}

export function priorityClinicalClaims(article: Article) {
  const priority = priorityPattern;
  const claims: string[] = [];
  let clinicalLevel: number | undefined;
  for (const line of article.body.split("\n")) {
    const heading = /^(#{1,3})\s+(.+)/.exec(line);
    if (heading) {
      if (clinicalLevel !== undefined && heading[1].length <= clinicalLevel)
        clinicalLevel = undefined;
      if (
        /\b(?:management|treatment|diagnostic criteria|contraindications?|dosing|dosage|algorithm)\b/i.test(
          heading[2],
        )
      )
        clinicalLevel ??= heading[1].length;
      continue;
    }
    const plain = line.replace(/\*/g, "");
    const meaningful = plain.trim() && !/^\s*(?:```|>\s*\[!|!\[|\|[\s|:-]+$)/.test(plain);
    if (meaningful && (clinicalLevel !== undefined || priority.test(plain))) claims.push(line);
  }
  claims.push(...partClaims(article).map((item) => item.claim));
  return [...new Set(claims)];
}

/** Heading text each body line sits under ("" outside any section). */
function sectionOf(body: string) {
  const map = new Map<string, string>();
  let current = "";
  // Group by the main (level 1–2) section; sub-headings belong to their parent section, so a
  // chapter with many small sub-headings still needs only one check per main section.
  const top = Math.min(
    ...body
      .split("\n")
      .map((line) => /^(#{1,3})\s/.exec(line)?.[1].length ?? 9)
      .filter((level) => level < 9),
    2,
  );
  for (const line of body.split("\n")) {
    const heading = /^(#{1,3})\s+(.+)/.exec(line);
    if (heading) {
      if (heading[1].length <= top || !current) current = heading[2].replace(/\*/g, "").trim();
    } else if (!map.has(line)) map.set(line, current);
  }
  return map;
}

export const sectionClaim = (heading: string) => "Section: " + heading;

/**
 * Priority claims still lacking verified evidence. One verified entry can cover a whole section
 * ("Section: Management") or a single line, so a reviewer checks each section once against its
 * source instead of typing every line.
 */
export function unverifiedClinicalClaims(article: Article, evidence: ArticleEvidence) {
  const verified = new Set(
    evidence
      .filter((entry) => entry.status === "Verified" && entry.source.trim() && entry.locator.trim())
      .map((entry) => normalizedClaim(entry.claim)),
  );
  const sections = sectionOf(article.body);
  const parts = new Map(partClaims(article).map((item) => [item.claim, item.section]));
  return priorityClinicalClaims(article)
    .map((claim) => ({ claim, section: sections.get(claim) ?? parts.get(claim) ?? "" }))
    .filter(
      ({ claim, section }) =>
        !verified.has(normalizedClaim(claim)) &&
        !(section && verified.has(normalizedClaim(sectionClaim(section)))),
    );
}

export function clinicalEvidenceIssues(article: Article, evidence: ArticleEvidence) {
  const missing = unverifiedClinicalClaims(article, evidence);
  const bySection = new Map<string, number>();
  for (const { section } of missing)
    if (section) bySection.set(section, (bySection.get(section) ?? 0) + 1);
  return [
    ...[...bySection].map(
      ([section, count]) =>
        `Priority clinical claim needs verified source evidence: section "${section}" (${count} clinical line${count === 1 ? "" : "s"})`,
    ),
    ...missing
      .filter(({ section }) => !section)
      .map(
        ({ claim }) => `Priority clinical claim needs verified source evidence: ${claim.trim()}`,
      ),
  ];
}

/** Checklist rows to add: one per unverified section, one per stray line, none already listed. */
export function suggestedEvidenceRows(article: Article, evidence: ArticleEvidence) {
  const listed = new Set(evidence.map((entry) => normalizedClaim(entry.claim)));
  const rows: string[] = [];
  for (const { claim, section } of unverifiedClinicalClaims(article, evidence)) {
    const text = section ? sectionClaim(section) : claim.trim();
    if (!listed.has(normalizedClaim(text)) && !rows.includes(text)) rows.push(text);
  }
  return rows;
}

export type NoteFinding = {
  category:
    | "Structure"
    | "Coverage"
    | "Repetition"
    | "References"
    | "Medical review"
    | "Illustrations"
    | "Practice";
  message: string;
};
export function articleReviewFindings(article: Article): NoteFinding[] {
  const findings: NoteFinding[] = [];
  const add = (category: NoteFinding["category"], message: string) =>
    findings.push({ category, message });
  const blocks = parseBlocks(article.body);
  const headings = blocks.filter((block) => block.kind === "heading" && block.level !== 3);
  if (!headings.length) add("Structure", "Add H2 sections for distinct concepts.");
  else if (
    headings.some((block, index) => !new RegExp("^" + (index + 1) + "[.)]\\s").test(block.text))
  )
    add("Structure", "Use sequential numbered H2 sections; existing content is preserved.");
  const prose = blocks.filter((block) => block.kind === "paragraph").map((block) => block.text);
  const bullets = blocks
    .filter((block) => block.kind === "list" || block.kind === "ordered")
    .flatMap((block) => block.text.split("\n"));
  const words = (text: string) => text.trim().split(/\s+/).length;
  if (prose.some((text) => words(text) > 60))
    add(
      "Structure",
      "Consider meaningful nested bullets for long paragraphs; retain clinical qualifiers.",
    );
  const bulletWords = bullets.reduce((sum, text) => sum + words(text), 0);
  const proseWords = prose.reduce((sum, text) => sum + words(text), 0);
  if (bulletWords + proseWords > 40 && bulletWords / (bulletWords + proseWords) < 0.8)
    add(
      "Structure",
      "Most prose is not point-wise yet. Prefer bullets where appropriate; tables and callouts are assessed separately.",
    );
  const seen = new Set<string>();
  for (const text of [...prose, ...bullets]) {
    const key = normalizedClaim(text);
    if (key.length > 20 && seen.has(key)) {
      add("Repetition", "Repeated passages or bullets need editorial review.");
      break;
    }
    seen.add(key);
  }
  if (article.pearls.length < 5 || article.pearls.length > 8)
    add("Coverage", "Prefer 5–8 distinct, supported Rapid Recall points.");
  if (article.mcqs.length < 3 || article.mcqs.length > 5)
    add("Practice", "Prefer 3–5 original questions covering distinct objectives.");
  if (
    article.mcqs.some((question) =>
      question.options.some((option) =>
        /\b(all|none|both) of the (above|following)\b/i.test(option),
      ),
    )
  )
    add(
      "Practice",
      "Replace 'all/none of the above' options with four plausible, homogeneous options.",
    );
  if (headings.length && !blocks.some((block) => block.kind === "key"))
    add(
      "Structure",
      "Add a Key Concept box (> [!KEY]) with the 3–5 must-know points near the start so the topic can be scanned quickly.",
    );
  const sectionsWithoutVisual = blocks.flatMap((block, index) => {
    if (
      block.kind !== "heading" ||
      !/classification|types|causes|aetiology|etiology/i.test(block.text)
    )
      return [];
    const end = blocks.findIndex(
      (next, position) =>
        position > index && next.kind === "heading" && (next.level ?? 2) <= (block.level ?? 2),
    );
    const section = blocks.slice(index + 1, end < 0 ? blocks.length : end);
    return section.some((item) => ["tree", "table", "image"].includes(item.kind))
      ? []
      : [block.text.replace(/^\d+[.)]\s*/, "")];
  });
  if (sectionsWithoutVisual.length)
    add(
      "Illustrations",
      `Consider a classification tree or table for: ${sectionsWithoutVisual.join(", ")}.`,
    );
  add(
    "Coverage",
    "Confirm essential topic-specific concepts against the retrieved sources; structural checks cannot determine completeness.",
  );
  const blueprint = blueprints[detectTopicType(article.subject, article.topic)];
  add(
    "Coverage",
    `Suggested teaching sequence (${blueprint.label}): ${blueprint.sections.map((section) => section.heading).join(" → ")}. Omit sections that do not apply.`,
  );
  if (!article.references.length)
    add("References", "No references supplied. Add verified metadata and claim-level support.");
  else
    add(
      "References",
      "Source links and numbered citations still require claim-level verification; metadata alone is not evidence.",
    );
  // Only high-risk lines need a citation; explanations, definitions and mechanisms do not.
  const uncited = blocks
    .filter((block) =>
      [
        "list",
        "ordered",
        "paragraph",
        "table",
        "case",
        "key",
        "clinical",
        "trap",
        "pearl",
        "detail",
      ].includes(block.kind),
    )
    .flatMap((block) => block.text.split("\n"))
    .filter(
      (line) =>
        !/^\s*(?:\|[\s|:-]+\|?\s*$|```)/.test(line) &&
        // A section's one-line bold takeaway summarises the cited bullets below it.
        !/^\*\*[^*\n].*\*\*[.:]?$/.test(line.trim()) &&
        lineNeedsCitation(line),
    );
  if (uncited.length)
    add(
      "References",
      `${uncited.length} line${uncited.length === 1 ? "" : "s"} with a dose, number, cut-off, criterion or "of choice" claim ${uncited.length === 1 ? "has" : "have"} no citation. Add the [n] marker so the reviewer can check it.`,
    );
  // Mind maps, flowcharts, trees, algorithms and diagrams carry no citation marks.
  if (
    blocks.some(
      (block) =>
        ["flow", "tree", "algorithm", "diagram"].includes(block.kind) &&
        /\[\d+(?:\s*[,–-]\s*\d+)*\](?!\()/.test(block.text),
    )
  )
    add(
      "References",
      "Remove citation marks from trees, flowcharts, algorithms and diagrams; cite the matching bullet in the section instead.",
    );
  const clinicalLines = priorityClinicalClaims(article).length;
  if (clinicalLines)
    add(
      "Medical review",
      `${clinicalLines} dose, threshold or management line${clinicalLines === 1 ? "" : "s"} to check against sources. They are grouped by section under Claim evidence; verify each section there.`,
    );
  add(
    "Medical review",
    "Human review must resolve accuracy, contradictions, outdated guidance and ambiguous answers. No automated medical approval.",
  );
  const illustrations = blocks.filter((block) =>
    ["image", "flow", "tree", "diagram"].includes(block.kind),
  );
  if (!illustrations.length)
    add(
      "Illustrations",
      "Consider 1–3 original visuals where they improve learning; missing images do not justify invented content.",
    );
  if (
    blocks.some(
      (block) =>
        (block.kind === "image" &&
          tileImages(block).some((item) => safeImage(item.source) && !item.credit?.trim())) ||
        (block.kind === "diagram" && !parseDiagram(block.text).credit.trim()),
    )
  )
    add(
      "Illustrations",
      "Add the source and licence for every image and labelled diagram (e.g. Original illustration, or the licence of a reused image).",
    );
  if (
    blocks.some((block) => block.kind === "diagram" && parseDiagram(block.text).points.length < 2)
  )
    add("Illustrations", "Labelled diagrams need at least two placed labels for Test me mode.");
  for (const block of blocks)
    if (block.kind === "algorithm")
      for (const issue of algorithmIssues(block.text)) add("Illustrations", "Algorithm: " + issue);
  if (blocks.some((block) => tileImages(block).some((item) => !item.caption.trim())))
    add(
      "Illustrations",
      "Add descriptive alt text and check image labels, placement and reuse rights.",
    );
  return findings;
}

export function parseMarkdownArticle(text: string): Partial<Article> {
  const header = /^\s*```med-chapters\s*\r?\n([\s\S]*?)\r?\n```\s*(?:\r?\n|$)/.exec(text);
  if (header) {
    const metadata = JSON.parse(header[1]);
    return articleImportV1.parse({
      ...metadata,
      article: { ...metadata?.article, body: text.slice(header[0].length).trim() },
    }).article;
  }
  const title = /^#\s+(.+?)\s*$/m.exec(text)?.[1];
  return {
    body: text,
    ...(title
      ? {
          title,
          slug: title
            .toLowerCase()
            .normalize("NFKD")
            .replace(/[^a-z0-9]+/g, "-")
            .replace(/^-|-$/g, "")
            .slice(0, 120)
            .replace(/-$/, ""),
        }
      : {}),
  };
}

/** Lines a checklist row covers: every line of a "Section: …" or the single claimed line. */
function linesForRow(article: Article, claim: string) {
  const section = /^Section:\s*(.+)$/.exec(claim.trim())?.[1];
  if (!section) return [claim];
  const bodySections = sectionOf(article.body);
  const fromBody = [...bodySections].filter(([, name]) => name === section).map(([line]) => line);
  const fromParts = partClaims(article)
    .filter((item) => item.section === section)
    .map((item) => item.claim);
  return [...fromBody, ...fromParts];
}

/**
 * Pre-fills a checklist row from the chapter's own citations: the titles of the references the
 * covered lines cite, and any edition/chapter/pages recorded for them. The reviewer still checks
 * the section against those sources and clicks Verify.
 */
export function citedEvidence(article: Article, claim: string) {
  const numbers = [
    ...new Set(
      linesForRow(article, claim).flatMap((line) =>
        [...line.matchAll(/\[(\d+)\]/g)].map((match) => Number(match[1])),
      ),
    ),
  ]
    .filter((n) => n >= 1 && n <= article.references.length)
    .sort((a, b) => a - b);
  const references = numbers.map((n) => ({ n, ref: article.references[n - 1] }));
  const source = references
    .map(({ ref }) => ref.title + (ref.edition ? ` (${ref.edition})` : ""))
    .join("; ")
    .slice(0, 500);
  const locator = references
    .map(({ n, ref }) => {
      const where = [ref.chapter, ref.pages && "pp. " + ref.pages].filter(Boolean).join(", ");
      return `[${n}]${where ? " " + where : ""}`;
    })
    .join("; ")
    .slice(0, 500);
  return { source, locator, cited: numbers };
}

/**
 * Rows that can go: exact duplicates (the verified copy is kept) and unverified rows that no
 * longer cover any flagged claim, e.g. after the chapter was edited. Returns the cleaned list.
 */
export function tidyEvidence(article: Article, evidence: ArticleEvidence) {
  const flagged = new Set(
    priorityClinicalClaims(article).flatMap((claim) => {
      const section = sectionOf(article.body).get(claim);
      const part = partClaims(article).find((item) => item.claim === claim)?.section;
      return [
        normalizedClaim(claim),
        ...[section, part].filter(Boolean).map((name) => normalizedClaim(sectionClaim(name!))),
      ];
    }),
  );
  const ordered = [...evidence].sort(
    (a, b) => Number(b.status === "Verified") - Number(a.status === "Verified"),
  );
  const seen = new Set<string>();
  const kept = new Set<ArticleEvidence[number]>();
  for (const entry of ordered) {
    const key = normalizedClaim(entry.claim);
    if (!key || seen.has(key)) continue;
    if (entry.status !== "Verified" && !flagged.has(key)) continue;
    seen.add(key);
    kept.add(entry);
  }
  return evidence.filter((entry) => kept.has(entry));
}
