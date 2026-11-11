// Learning features: chapter connections, revision sheet, labelled diagrams, image credits,
// clinical cases and case-linked MCQs.
import assert from "node:assert/strict";
import { registerHooks } from "node:module";

registerHooks({
  resolve(specifier, context, nextResolve) {
    const internal =
      /^\.\/(blocks|brand|content|note-format|topic-blueprints|diagram|clinical-case|algorithm|topic-links|revision-sheet|article-evidence|article-package|commons)$/.test(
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
assert.match(
  revisionNoteFormat,
  /Wikimedia Commons files with their exact File: title and licence/,
);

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
// The one-ZIP prompt puts images in an images/ folder; captions may name them with that path.
const folderPackage = readArticlePackage(
  zipSync({
    "article.json": strToU8(JSON.stringify({ schemaVersion: 1, article: seed })),
    "visual_captions.json": strToU8(
      JSON.stringify([
        {
          file: "images/01-pinna.png",
          after_heading: "## Pinna landmarks",
          caption: "Pinna landmarks",
          credit: "Original illustration",
        },
      ]),
    ),
    "images/01-pinna.png": png,
  }),
);
assert.equal(folderPackage.images[0].caption, "Pinna landmarks");
assert.equal(folderPackage.images[0].heading, "Pinna landmarks");
const legacyPackage = readArticlePackage(
  pkg({ "pinna.png": { heading: "Pinna landmarks", caption: "Pinna landmarks" } }),
);
assert.equal(legacyPackage.images[0].credit, "");
assert.doesNotMatch(
  placePackageImages("## Pinna landmarks", [{ ...legacyPackage.images[0], url: media }]),
  /"/,
);

// 9b. Mixed ZIPs: a cropped image file and a Commons image, each placed under its own heading.
const mixed = readArticlePackage(
  pkg([
    {
      file: "pinna.png",
      after_heading: "Pinna landmarks",
      caption: "My crop",
      credit: "Own notes",
    },
    { commons: "File:Gray786.png", after_heading: "## Start with the map", caption: "" },
  ]),
);
assert.equal(mixed.images.length, 1);
assert.deepEqual(mixed.commons, [
  { name: "File:Gray786.png", heading: "Start with the map", caption: "" },
]);
const mixedBody = placePackageImages("## Start with the map\n\nA\n\n## Pinna landmarks\n\nB", [
  { heading: "Pinna landmarks", caption: "My crop", url: media, credit: "Own notes" },
  {
    heading: "Start with the map",
    caption: "Oblique section",
    url: media,
    credit: "Henry Vandyke Carter · Public domain · commons.wikimedia.org/wiki/File:Gray786.png",
  },
]);
const placedKinds = parseBlocks(mixedBody).map((block) =>
  block.kind === "image" ? "image:" + block.caption : block.kind + ":" + block.text,
);
assert.deepEqual(placedKinds, [
  "heading:Start with the map",
  "paragraph:A",
  "image:Oblique section",
  "heading:Pinna landmarks",
  "paragraph:B",
  "image:My crop",
]);
assert.throws(
  () => readArticlePackage(pkg([{ file: "pinna.png", commons: "File:X.png", caption: "Both" }])),
  /file \(or a Wikimedia Commons title\)/,
);
assert.throws(
  () => readArticlePackage(pkg([{ commons: "Gray786.png", caption: "No prefix" }])),
  /file \(or a Wikimedia Commons title\)/,
);
assert.throws(
  () =>
    readArticlePackage(
      pkg([
        { commons: "File:A.png", caption: "" },
        { commons: "File:A.png", caption: "" },
      ]),
    ),
  /same Commons image more than once/,
);

// 10. Wikimedia Commons: only reusable licences, TASL-style credit, trusted image hosts only.
const { reusableLicence, commonsCredit, commonsImages } = await import("../lib/commons.ts");
const meta = (code, short, extra = {}) => ({
  License: { value: code },
  LicenseShortName: { value: short },
  ...extra,
});
assert.equal(reusableLicence(meta("pd", "Public domain")), "Public domain");
assert.equal(reusableLicence(meta("cc0", "CC0")), "CC0");
assert.equal(reusableLicence(meta("cc-by-4.0", "CC BY 4.0")), "CC BY 4.0");
assert.equal(reusableLicence(meta("cc-by-sa-3.0", "CC BY-SA 3.0")), "CC BY-SA 3.0");
assert.equal(reusableLicence(meta("cc-by-nc-4.0", "CC BY-NC 4.0")), null);
assert.equal(reusableLicence(meta("cc-by-nd-4.0", "CC BY-ND 4.0")), null);
assert.equal(reusableLicence(meta("", "Fair use", { NonFree: { value: "true" } })), null);
assert.equal(reusableLicence(meta("", "")), null);
assert.equal(
  commonsCredit("File:Gray786.png", "Public domain", "Henry Vandyke Carter"),
  "Henry Vandyke Carter · Public domain · commons.wikimedia.org/wiki/File:Gray786.png",
);
assert(commonsCredit("File:A.png", "CC BY 4.0", "x".repeat(400)).length <= 200);
const page = (title, thumb, mime, extmetadata) => ({
  title,
  imageinfo: [
    {
      url: thumb,
      thumburl: thumb,
      descriptionurl: "https://commons.wikimedia.org/wiki/" + title,
      mime,
      extmetadata,
    },
  ],
});
const found = commonsImages([
  page(
    "File:Ok.png",
    "https://upload.wikimedia.org/a/Ok.png",
    "image/png",
    meta("pd", "Public domain", { Artist: { value: '<a href="x">Henry <b>Carter</b></a>' } }),
  ),
  page(
    "File:Thumb.svg",
    "https://thumb.wikimedia.org/a/Thumb.svg.png",
    "image/svg+xml",
    meta("cc-by-4.0", "CC BY 4.0"),
  ),
  page(
    "File:Nc.png",
    "https://upload.wikimedia.org/a/Nc.png",
    "image/png",
    meta("cc-by-nc-4.0", "CC BY-NC 4.0"),
  ),
  page("File:Evil.png", "https://evil.example/a.png", "image/png", meta("pd", "Public domain")),
  page(
    "File:Anim.gif",
    "https://upload.wikimedia.org/a/Anim.gif",
    "image/gif",
    meta("pd", "Public domain"),
  ),
]);
assert.deepEqual(
  found.map((image) => image.title),
  ["File:Ok.png", "File:Thumb.svg"],
);
assert.equal(found[0].author, "Henry Carter");
assert.match(
  found[1].credit,
  /^Unknown author · CC BY 4\.0 · commons\.wikimedia\.org\/wiki\/File:Thumb\.svg$/,
);

// 10. Clickable algorithms: parsing, completeness checks and Markdown round-trip.
const { parseAlgorithm, algorithmIssues } = await import("../lib/algorithm.ts");
const algo = [
  "? Jaundice in the first 24 hours",
  "  Yes",
  "    = Pathological: urgent TSB [1]",
  "    = Blood group and DCT",
  "  No",
  "    ? Conjugated bilirubin raised",
  "      Yes",
  "        = Evaluate cholestasis",
  "      No",
  "        = Plot on the hour-specific chart",
].join("\n");
const tree = parseAlgorithm(algo);
assert.equal(tree.kind, "question");
assert.deepEqual(
  tree.options.map((option) => option.label),
  ["Yes", "No"],
);
assert.equal(tree.options[0].next.text, "Pathological: urgent TSB [1]\nBlood group and DCT");
assert.equal(tree.options[1].next.options[1].next.text, "Plot on the hour-specific chart");
assert.deepEqual(algorithmIssues(algo), []);
assert.ok(algorithmIssues("? Only one\n  Yes\n    = Done").length >= 1);
assert.ok(
  algorithmIssues("? Dangling\n  Yes\n  No\n    = End").some((m) => m.includes("leads nowhere")),
);
assert.ok(algorithmIssues("Not an algorithm").length === 1);
const algoBody = "## 1. Approach\n\n```algorithm\n" + algo + "\n```";
const algoBlocks = parseBlocks(algoBody);
assert.equal(algoBlocks[1].kind, "algorithm");
assert.equal(algoBlocks[1].text, algo);
assert.equal(serializeBlocks(algoBlocks), algoBody);
assert.match(revisionNoteFormat, /```algorithm/);

// 11. Calculators: standard formulas give the textbook answers.
const { calculators, calculatorById } = await import("../lib/calculators.ts");
const run = (id, values) =>
  Object.fromEntries(
    calculatorById(id)
      .compute(values)
      .map((r) => [r.label, r.value]),
  );
assert.equal(run("maintenance-fluids", { weight: 25 })["Daily maintenance"], "1600 mL/day");
assert.equal(run("maintenance-fluids", { weight: 25 })["Hourly rate (4-2-1 rule)"], "65 mL/h");
assert.equal(run("maintenance-fluids", { weight: 8 })["Daily maintenance"], "800 mL/day");
assert.equal(run("parkland", { weight: 70, tbsa: 30 })["Total in first 24 hours"], "8400 mL");
assert.equal(
  run("parkland", { weight: 70, tbsa: 30 })["First 8 hours (from time of burn)"],
  "4200 mL",
);
assert.equal(run("anion-gap", { na: 140, cl: 100, hco3: 10, albumin: 2 })["Anion gap"], "30 mEq/L");
assert.equal(
  run("anion-gap", { na: 140, cl: 100, hco3: 10, albumin: 2 })["Albumin-corrected anion gap"],
  "35 mEq/L",
);
assert.equal(run("corrected-calcium", { ca: 7.5, albumin: 2 })["Corrected calcium"], "9.1 mg/dL");
assert.equal(run("corrected-sodium", { na: 130, glucose: 600 })["Corrected sodium"], "138 mEq/L");
assert.equal(run("bsa", { weight: 70, height: 170 })["Body surface area"], "1.82 m²");
assert.equal(run("bmi", { weight: 70, height: 170 })["BMI"], "24.2 kg/m²");
assert.equal(run("qtc", { qt: 400, hr: 60 })["QTc (Bazett)"], "400 ms");
assert.equal(run("ett-size", { age: 4 })["Uncuffed tube"], "5 mm ID");
assert.equal(run("ett-size", { age: 4 })["Oral depth at lips"], "14 cm");
assert.equal(
  run("dehydration-deficit", { weight: 10, percent: 10 })["Estimated deficit"],
  "1000 mL",
);
assert.equal(run("apgar", { a: 1, p: 2, g: 2, t: 2, r: 2 })["APGAR score"], "9 / 10");
assert.equal(run("gcs", { e: 4, v: 5, m: 6 })["GCS"], "15 / 15 (E4 V5 M6)");
assert.equal(run("edd", { lmp: Date.UTC(2026, 0, 1) })["Expected date of delivery"], "8 Oct 2026");
assert.equal(run("egfr-ckd-epi", { scr: 0.7, age: 50, sex: 1 })["eGFR"], "105 mL/min/1.73 m²");
assert.equal(run("schwartz", { height: 100, scr: 0.5 })["eGFR"], "83 mL/min/1.73 m²");
assert.equal(
  run("cockcroft-gault", { age: 60, weight: 70, scr: 1, sex: 0 })["Creatinine clearance"],
  "78 mL/min",
);
assert.equal(run("fena", { una: 40, pna: 140, ucr: 100, pcr: 2 })["FENa"], "0.57 %");
assert.equal(run("winters", { hco3: 12, paco2: 26 })["Expected PaCO₂"], "24–28 mmHg");
assert.equal(run("anc", { wbc: 4000, neut: 40, bands: 10 })["ANC"], "2000 cells/µL");
assert.equal(run("mentzer", { mcv: 65, rbc: 5.5 })["Mentzer index"], "11.8");
assert.equal(
  run("child-pugh", { bili: 1, alb: 2, inr: 1, asc: 2, enc: 1 })["Child–Pugh"],
  "7 (class B)",
);
assert.equal(run("meld", { bili: 1, inr: 1, cr: 1, dialysis: 0 })["MELD"], "6");
assert.equal(
  run("alvarado", { m: 1, a: 1, n: 1, t: 2, r: 1, e: 1, l: 2, s: 1 })["Alvarado score"],
  "10 / 10",
);
assert.equal(run("bishop", { dil: 2, eff: 2, st: 1, con: 1, pos: 1 })["Bishop score"], "7 / 13");
assert.equal(run("weech", { months: 6 })["Expected weight"], "7.5 kg");
assert.equal(
  run("cha2ds2-vasc", { c: 1, h: 1, age: 2, d: 1, s: 2, v: 1, sc: 1 })["CHA₂DS₂-VASc"],
  "9 / 9",
);
assert.equal(run("curb-65", { c: 1, u: 1, r: 0, b: 0, age: 1 })["CURB-65"], "3 / 5");
assert.equal(
  run("aa-gradient", { fio2: 21, pao2: 90, paco2: 40, age: 30 })["A–a gradient"],
  "10 mmHg",
);
assert.equal(run("pf-ratio", { pao2: 80, fio2: 40 })["P/F ratio"], "200");
assert.equal(
  run("osmolality", { na: 140, glucose: 90, bun: 14, measured: 300 })["Calculated osmolality"],
  "290 mOsm/kg",
);
assert.match(
  calculatorById("bmi").compute({ weight: 70, height: 170 })[0].note,
  /Indian cut-offs: Overweight/,
);
assert.ok(calculators.every((item) => item.kind === "score" || item.kind === "formula"));
assert.equal(new Set(calculators.map((item) => item.id)).size, calculators.length);

// 12. Evidence drafted by the AI is imported as "Needs review" and matched to real sections.
const { draftedEvidence } = await import("../lib/article-evidence.ts");
const draftedRows = draftedEvidence(
  JSON.stringify({
    schemaVersion: 1,
    article: {},
    evidence: [
      { claim: "Section: Management", source: "Nelson", locator: "p. 12", status: "Verified" },
      { claim: "Section: management", source: "dup", locator: "" },
      { claim: "", source: "x" },
      "junk",
    ],
  }),
  undefined,
  ["4. Management"],
);
assert.deepEqual(draftedRows, [
  { claim: "Section: 4. Management", source: "Nelson", locator: "p. 12", status: "Needs review" },
]);
assert.deepEqual(draftedEvidence("# plain markdown"), []);
assert.equal(draftedEvidence("", [{ claim: "Section: Summary" }])[0].status, "Needs review");

console.log(
  "Learning features: image credits, labelled diagrams, clinical cases, case-linked MCQs, chapter connections, revision sheet, offline export, ZIP image credits, Commons licence filtering and advisories passed.",
);
