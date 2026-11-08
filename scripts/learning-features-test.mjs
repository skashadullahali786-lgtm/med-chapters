// Learning features: chapter connections, revision sheet, labelled diagrams, image credits,
// clinical cases and case-linked MCQs.
import assert from "node:assert/strict";
import { registerHooks } from "node:module";

registerHooks({
  resolve(specifier, context, nextResolve) {
    const internal =
      /^\.\/(blocks|brand|content|note-format|topic-blueprints|diagram|clinical-case|topic-links|revision-sheet|article-evidence|article-package)$/.test(
        specifier,
      ) && context.parentURL?.includes("/lib/");
    return nextResolve(internal ? specifier + ".ts" : specifier, context);
  },
});

const { parseBlocks, serializeBlocks } = await import("../lib/blocks.ts");
const { articleSchema, seed } = await import("../lib/content.ts");
const { parseDiagram, serializeDiagram } = await import("../lib/diagram.ts");
const { parseCase } = await import("../lib/clinical-case.ts");
const { linkedSlugs, topicConnections } = await import("../lib/topic-links.ts");
const { revisionSheetMarkdown } = await import("../lib/revision-sheet.ts");
const { offlineDocument } = await import("../lib/offline.ts");
const { articleReviewFindings } = await import("../lib/article-import.ts");
const { revisionNoteFormat } = await import("../lib/note-format.ts");

const media = "/api/media?id=0f6b6c1e-7f1d-4f43-9a55-3d6d8c1b2a10";

// 1. Image credit uses the Markdown title and round-trips; legacy images are unchanged.
const credited = `![Pinna landmarks](${media} "Original illustration")`;
const [image] = parseBlocks(credited);
assert.equal(image.kind, "image");
assert.equal(image.credit, "Original illustration");
assert.equal(serializeBlocks([image]), credited);
const legacy = `![Old caption](${media})`;
assert.equal(parseBlocks(legacy)[0].credit, undefined);
assert.equal(serializeBlocks(parseBlocks(legacy)), legacy);

// 2. Labelled diagram: fields and points parse, clamp and serialize back.
const diagramText = [
  `image: ${media}`,
  "caption: Pinna landmarks",
  "credit: Original illustration",
  "42.5, 18 | Helix",
  "120, -4 | Out of range",
].join("\n");
const diagram = parseDiagram(diagramText);
assert.equal(diagram.image, media);
assert.deepEqual(diagram.points[0], { x: 42.5, y: 18, label: "Helix" });
assert.deepEqual(diagram.points[1], { x: 100, y: 0, label: "Out of range" });
assert.equal(
  serializeDiagram(diagram),
  [
    `image: ${media}`,
    "caption: Pinna landmarks",
    "credit: Original illustration",
    "42.5, 18 | Helix",
    "100, 0 | Out of range",
  ].join("\n"),
);
const fencedDiagram = "```diagram\n" + diagramText + "\n```";
assert.equal(parseBlocks(fencedDiagram)[0].kind, "diagram");
assert.equal(serializeBlocks(parseBlocks(fencedDiagram)), fencedDiagram);

// 3. Clinical case: scenario, multi-line answers and blank lines between steps.
const caseText = [
  "A 4-year-old has facial swelling.",
  "",
  "Urine shows heavy proteinuria.",
  "",
  "? What is the most likely diagnosis?",
  "= Nephrotic syndrome [1].",
  "See [[nephrotic-syndrome]].",
  "",
  "? Next step?",
  "= Check serum albumin.",
].join("\n");
const clinical = parseCase(caseText);
assert.equal(
  clinical.scenario,
  "A 4-year-old has facial swelling.\n\nUrine shows heavy proteinuria.",
);
assert.equal(clinical.steps.length, 2);
assert.equal(clinical.steps[0].answer, "Nephrotic syndrome [1].\nSee [[nephrotic-syndrome]].");
const fencedCase = "```case\n" + caseText + "\n```";
const caseBlocks = parseBlocks("## 1. Overview\n\n" + fencedCase + "\n\nAfter the case.");
assert.deepEqual(
  caseBlocks.map((block) => block.kind),
  ["heading", "case", "paragraph"],
);
assert.equal(caseBlocks[1].text, caseText);
assert.equal(
  serializeBlocks(caseBlocks),
  "## 1. Overview\n\n" + fencedCase + "\n\nAfter the case.",
);

// 4. Schema: optional prerequisites and shared MCQ cases; v1 imports without them still parse.
const v1 = articleSchema.parse(seed);
assert.equal(v1.prerequisites, undefined);
const linked = articleSchema.parse({
  ...seed,
  prerequisites: ["cellular-injury"],
  mcqs: seed.mcqs.map((question) => ({ ...question, case: "Shared scenario" })),
});
assert.deepEqual(linked.prerequisites, ["cellular-injury"]);
assert.equal(linked.mcqs[0].case, "Shared scenario");
assert.throws(() => articleSchema.parse({ ...seed, prerequisites: ["Not A Slug"] }));

// 5. Connections: builds on, leads to (reverse prerequisites), mentioned in (inline links).
assert.deepEqual(
  linkedSlugs("See [[cell-injury]] and [[necrosis|necrosis types]] then [[cell-injury]]."),
  ["cell-injury", "necrosis"],
);
const make = (slug, extra = {}) => ({ ...seed, slug, title: slug, ...extra });
const cell = make("cell-injury");
const necrosis = make("necrosis", { prerequisites: ["cell-injury", "missing-topic"] });
const infarct = make("infarction", { body: "Infarcts show [[necrosis]] after [[cell-injury]]." });
const library = [cell, necrosis, infarct];
const forNecrosis = topicConnections(necrosis, library);
assert.deepEqual(
  forNecrosis.buildsOn.map((item) => item.slug),
  ["cell-injury"],
);
assert.deepEqual(
  forNecrosis.mentionedIn.map((item) => item.slug),
  ["infarction"],
);
const forCell = topicConnections(cell, library);
assert.deepEqual(
  forCell.leadsTo.map((item) => item.slug),
  ["necrosis"],
);
assert.deepEqual(
  forCell.mentionedIn.map((item) => item.slug),
  ["infarction"],
);

// 6. Revision sheet keeps takeaways, boxes, tables, trees and diagrams; drops prose and DETAIL.
const body = [
  "## 1. Overview",
  "Long explanatory prose that should not appear.",
  "",
  "> [!KEY]",
  "> - Must know [1]",
  "",
  "## 2. Causes",
  "**Two main groups.**",
  "",
  "```tree",
  "Causes",
  "  Group A",
  "```",
  "",
  "> [!DETAIL]",
  "> - Optional depth",
  "",
  "## 3. Prose only",
  "Nothing to keep here.",
  "",
  "## 4. Picture",
  "### Landmarks",
  fencedDiagram,
].join("\n");
const sheet = revisionSheetMarkdown({ ...seed, body });
assert.match(sheet, /## 1\. Overview\n\n> \[!KEY\]/);
assert.match(sheet, /## 2\. Causes\n\n\*\*Two main groups\.\*\*\n\n```tree/);
assert.match(sheet, /## 4\. Picture\n\n### Landmarks\n\n```diagram/);
assert.doesNotMatch(sheet, /Long explanatory prose|Optional depth|Prose only/);
assert.match(sheet, /## Rapid recall\n\n- /);
assert.match(sheet, /## Question takeaways\n\n- /);

// 7. Offline export: diagram legend and markers, case steps, topic links as text, image credit.
const offline = offlineDocument(
  {
    ...seed,
    body:
      fencedDiagram + "\n\n" + fencedCase + "\n\nSee [[cell-injury|cell injury]].\n\n" + credited,
  },
  { [media]: "data:image/png;base64,AAAA" },
);
assert.match(offline, /<span class="mk" style="left:42.5%;top:18%">1<\/span>/);
assert.match(offline, /<ol><li>Helix<\/li>/);
assert.match(offline, /<section class="case"><strong>Clinical case<\/strong>/);
assert.match(offline, /<summary>What is the most likely diagnosis\?<\/summary>/);
assert.match(offline, /<em>cell injury<\/em>/);
assert.match(offline, /Pinna landmarks · Original illustration/);

// 8. Advisories for missing credits and under-labelled diagrams; prompt rules mention the formats.
const uncredited = articleReviewFindings({
  ...seed,
  body: `## 1. Overview\n\n![Figure](${media})\n\n\`\`\`diagram\nimage: ${media}\n10, 10 | One\n\`\`\``,
}).map((finding) => finding.message);
assert(uncredited.some((message) => message.startsWith("Add the source and licence")));
assert(uncredited.some((message) => message.includes("at least two placed labels")));
assert.match(revisionNoteFormat, /```case/);
assert.match(revisionNoteFormat, /\[\[topic-slug\]\]/);
assert.match(revisionNoteFormat, /"case" field/);
assert.match(revisionNoteFormat, /source and licence/);

// 9. ZIP packages: visual_captions.json may carry a credit; older caption files still work.
const { zipSync, strToU8 } = await import("fflate");
const { readArticlePackage, placePackageImages } = await import("../lib/article-package.ts");
const png = Uint8Array.from([137, 80, 78, 71, 13, 10, 26, 10, 0, 0, 0, 0]);
const pkg = (captions) =>
  zipSync({
    "article.json": strToU8(JSON.stringify({ schemaVersion: 1, article: seed })),
    "visual_captions.json": strToU8(JSON.stringify(captions)),
    "pinna.png": png,
  });
const withCredit = readArticlePackage(
  pkg([
    {
      file: "pinna.png",
      after_heading: "Pinna landmarks",
      caption: "Pinna landmarks",
      credit: "Original illustration",
    },
  ]),
);
assert.equal(withCredit.images[0].credit, "Original illustration");
const placed = placePackageImages("## Pinna landmarks\n\nText", [
  { ...withCredit.images[0], url: media },
]);
assert.match(placed, /!\[Pinna landmarks\]\(\/api\/media\?id=[^ ]+ "Original illustration"\)/);
assert.equal(
  parseBlocks(placed).find((block) => block.kind === "image").credit,
  "Original illustration",
);
const legacyPackage = readArticlePackage(
  pkg({ "pinna.png": { heading: "Pinna landmarks", caption: "Pinna landmarks" } }),
);
assert.equal(legacyPackage.images[0].credit, "");
assert.doesNotMatch(
  placePackageImages("## Pinna landmarks", [{ ...legacyPackage.images[0], url: media }]),
  /"/,
);

console.log(
  "Learning features: image credits, labelled diagrams, clinical cases, case-linked MCQs, chapter connections, revision sheet, offline export, ZIP image credits and advisories passed.",
);
