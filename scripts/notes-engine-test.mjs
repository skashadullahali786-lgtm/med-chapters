import assert from "node:assert/strict";
import { registerHooks } from "node:module";
import { fileURLToPath } from "node:url";
import fs from "node:fs";
import ts from "typescript";
import React from "react";
import { renderToStaticMarkup } from "react-dom/server";

const root = new URL("../", import.meta.url);
registerHooks({
  resolve(specifier, context, next) {
    // Next's CommonJS entry points need their file extension under plain Node ESM.
    if (specifier === "next/link") return next("next/link.js", context);
    let candidate;
    if (specifier.startsWith("@/")) candidate = new URL(specifier.slice(2), root);
    else if (
      specifier.startsWith(".") &&
      context.parentURL?.startsWith(root.href) &&
      !context.parentURL.includes("/node_modules/")
    )
      candidate = new URL(specifier, context.parentURL);
    if (candidate && !/\.(?:tsx?|mjs|json)$/.test(candidate.pathname)) {
      for (const ext of [".ts", ".tsx"])
        if (fs.existsSync(fileURLToPath(candidate) + ext))
          return next(candidate.href + ext, context);
    }
    return next(specifier, context);
  },
  load(url, context, next) {
    if (url.endsWith(".tsx") && url.startsWith(root.href))
      return {
        format: "module",
        shortCircuit: true,
        source: ts.transpileModule(fs.readFileSync(fileURLToPath(url), "utf8"), {
          compilerOptions: {
            jsx: ts.JsxEmit.ReactJSX,
            module: ts.ModuleKind.ESNext,
            target: ts.ScriptTarget.ES2022,
          },
        }).outputText,
      };
    return next(url, context);
  },
});
const { seed } = await import("../lib/content.ts");
const { parseBlocks, serializeBlocks, rapidRecallPlacement } = await import("../lib/blocks.ts");
const {
  parseArticleImport,
  parseMarkdownArticle,
  articleQualityIssues,
  articleReviewFindings,
  clinicalEvidenceIssues,
} = await import("../lib/article-import.ts");
const { noteSections } = await import("../lib/note-sections.ts");
const { revisionNoteFormat, topicStructure } = await import("../lib/note-format.ts");
const { offlineDocument } = await import("../lib/offline.ts");
const { default: RichContent } = await import("../app/ui/rich-content.tsx");

const body = [
  "Short introduction.",
  "",
  "## 1. Core concept",
  "",
  "- **Parent** [1]",
  "  - Child with an important exception.",
  "    - Grandchild, preserving laterality and units.",
  "",
  "### Relationships",
  "",
  "| Feature | Comparison |",
  "| --- | --- |",
  "| **A** | Left \\| right |",
  "",
  "> [!DETAIL]",
  "> - Mechanism explains a finding.",
  ">   - Preserve this qualification.",
  "",
  "## 2. Reasoning",
  "",
  "> [!CLINICAL]",
  "> - **Finding:** Supported interpretation. [1]",
  "",
  "```flow",
  "Start",
  "Interpret in context",
  "```",
].join("\n");
const input = { schemaVersion: 1, article: { ...seed, body } };
const article = parseArticleImport(JSON.stringify(input));
assert.equal(article.formattingPreference, "compact_high_yield");
assert.equal(article.body, body);
assert.equal(parseMarkdownArticle(body).body, body);
const separated = parseBlocks(
  "- Parent\n\n  - Nested qualifier\n    wrapped continuation\n\n- Sibling",
);
assert.equal(separated.length, 1);
assert.equal(separated[0].text, "Parent\n  Nested qualifier wrapped continuation\nSibling");
assert.equal(parseBlocks("+ First\n  + Child")[0].kind, "list");
assert.equal(
  parseArticleImport(
    JSON.stringify({ ...input.article, status: "published", reviewConfirmed: true }),
  ).status,
  undefined,
);
assert.equal(
  parseBlocks(serializeBlocks(parseBlocks(body))).find((b) => b.kind === "table").text,
  "Feature\tComparison\n**A**\tLeft | right",
);
const sections = noteSections(parseBlocks(body));
assert.equal(sections.length, 3);
assert.equal(sections[0].heading, undefined);
assert.equal(sections[1].number, 1);
assert.ok(sections[1].entries.some((entry) => entry.block.level === 3));
assert.deepEqual(
  sections.flatMap((s) => [...(s.heading ? [s.start] : []), ...s.entries.map((e) => e.index)]),
  parseBlocks(body).map((_, i) => i),
);
assert.ok(rapidRecallPlacement(parseBlocks("## 3. Rapid Recall\n- Keep this.\n## 4. Next")) >= 0);
const html = renderToStaticMarkup(
  React.createElement(RichContent, { body, references: 2, collapsible: true }),
);
assert.match(html, /<details class="note-section" open="">/);
assert.match(html, /<h2 data-section="true" id="section-1">1\. Core concept/);
// Readers see no citation marks in the text; the sources are listed under References.
assert.match(html, /<ul><li><strong>Parent<\/strong><ul><li>Child/);
assert.doesNotMatch(html, /inline-citation|\[1\]/);
assert.match(html, /<th scope="col">Feature/);
assert.match(html, /Left \| right/);
assert.match(html, /tabindex="0"/);
assert.match(html, /<details class="note-explanation">/);
assert.match(html, /Preserve this qualification/);
assert.doesNotMatch(html, /href="#reference-1"/);
assert.match(
  renderToStaticMarkup(
    React.createElement(RichContent, { body: "- **Key fact [1]**", references: 1 }),
  ),
  /<strong>Key fact<\/strong>/,
);
const detailed = renderToStaticMarkup(
  React.createElement(RichContent, {
    body,
    references: 2,
    collapsible: true,
    explanation: "detailed",
  }),
);
assert.match(detailed, /<details class="note-explanation" open="">/);
assert.match(offlineDocument(article), /Detailed explanation<\/strong><ul><li>Mechanism/);
const legacy = renderToStaticMarkup(
  React.createElement(RichContent, { body: seed.body, references: 2, collapsible: true }),
);
assert.match(legacy, /note-section-number/);
assert.match(legacy, /Localize first:/);
assert.equal(articleQualityIssues(article).length, 0);
assert.ok(articleReviewFindings(seed).some((f) => f.category === "Structure"));
assert.ok(articleReviewFindings(seed).some((f) => f.category === "Medical review"));
assert.ok(
  articleQualityIssues({
    ...article,
    body: "## 1. Compare\n| A | B |\n| --- | --- |\n| Missing |",
  }).some((x) => /table/.test(x)),
);
assert.ok(
  articleQualityIssues({ ...article, body: body + "\nMissing [99]." }).some((x) =>
    /missing reference/.test(x),
  ),
);
assert.ok(
  articleQualityIssues({ ...article, body: body + "\n[citation needed]" }).some((x) =>
    /unsupported/.test(x),
  ),
);
assert.ok(
  articleQualityIssues({
    ...article,
    references: [...article.references, article.references[0]],
  }).some((x) => /repeats/.test(x)),
);
assert.ok(
  articleQualityIssues({
    ...article,
    references: [{ title: "Placeholder", url: "https://example.com" }],
  }).some((x) => /placeholder/.test(x)),
);
assert.ok(
  articleQualityIssues({
    ...article,
    mcqs: [{ ...seed.mcqs[0], options: ["same", "same", "other", "last"] }],
  }).some((x) => /duplicate options/.test(x)),
);
assert.throws(() =>
  parseArticleImport(
    JSON.stringify({ ...input, article: { ...article, mcqs: [{ ...seed.mcqs[0], answer: 4 }] } }),
  ),
);
assert.throws(() =>
  parseArticleImport(
    JSON.stringify({
      ...input,
      article: { ...article, mcqs: [{ ...seed.mcqs[0], options: ["only one"] }] },
    }),
  ),
);
const clinical = { ...article, body: body + "\n\n- **Review fixture:** 25 mg. [1]" };
assert.equal(clinicalEvidenceIssues(clinical, []).length, 1);
const evidence = [
  {
    claim: "Review fixture: 25 mg.",
    source: "Test-only source",
    locator: "Test-only section",
    status: "Verified",
  },
];
assert.equal(clinicalEvidenceIssues(clinical, evidence).length, 0);
assert.equal(
  clinicalEvidenceIssues(clinical, [{ ...evidence[0], status: "Needs review" }]).length,
  1,
);
assert.equal(
  clinicalEvidenceIssues(
    { ...article, flashcards: [{ front: "Review fixture", back: "25 mg." }] },
    [],
  ).length,
  1,
);
assert.equal(
  clinicalEvidenceIssues(
    { ...article, mcqs: [{ ...seed.mcqs[0], takeaway: "Review fixture 25 mg." }] },
    [],
  ).length,
  1,
);
assert.equal(
  clinicalEvidenceIssues(
    { ...article, body: "## 1. Core concept\n- Review fixture **25** mg." },
    [],
  ).length,
  1,
);
assert.deepEqual(
  clinicalEvidenceIssues(
    {
      ...article,
      body: "## 1. Management\n- A review-only algorithm fixture.\n### Follow-up\n- Another review-only step.\n## 2. Orientation\n- A nonclinical fixture.",
    },
    [],
  ),
  [
    'Priority clinical claim needs verified source evidence: section "1. Management" (2 clinical lines)',
  ],
);
assert.match(topicStructure("Anatomy", "Triangles"), /boundaries/);
assert.match(topicStructure("Pathology", "Cell injury"), /pathogenesis/);
assert.match(topicStructure("Medicine", "Approach to a symptom"), /stepwise assessment/);
assert.match(revisionNoteFormat, /80–90%/);
assert.match(revisionNoteFormat, /unpublished draft/);
const image = renderToStaticMarkup(
  React.createElement(RichContent, {
    body: "![Original diagram](/api/media?id=test-image)",
    references: 0,
  }),
);
assert.match(image, /<dialog/);
assert.match(image, /Zoom in/);
assert.match(image, /Enlarge Original diagram/);
const unsafe = renderToStaticMarkup(
  React.createElement(RichContent, {
    body: "![Private source](https://example.com/private.jpg)\n\n<script>bad()</script>",
    references: 0,
  }),
);
assert.doesNotMatch(unsafe, /<img|<script>/);
console.log(
  "Notes engine: schema, draft import, nested lists, table escaping/validation, detail views, section anchors, citations, clinical evidence, prompts, zoom and legacy content passed.",
);

if (process.argv.includes("--api")) {
  const base = process.env.MED_TEST_ORIGIN || "http://127.0.0.1:5175";
  const login = await fetch(base + "/signin-with-chatgpt?return_to=/", { redirect: "manual" });
  const cookie = login.headers.get("set-cookie")?.split(";")[0];
  assert.ok(cookie);
  const headers = { Cookie: cookie, Origin: base, "Content-Type": "application/json" };
  const save = async (data) => {
    const response = await fetch(base + "/api/library", {
      method: "POST",
      headers,
      body: JSON.stringify(data),
    });
    return { status: response.status, data: await response.json() };
  };
  const draft = await save({
    ...clinical,
    slug: "notes-engine-test-" + Date.now(),
    title: "Notes engine validation fixture",
    status: "draft",
  });
  assert.equal(draft.status, 200);
  const review = await save({ ...draft.data, status: "review" });
  assert.equal(review.status, 200);
  const blocked = await save({ ...review.data, status: "published", reviewConfirmed: true });
  assert.equal(blocked.status, 400);
  assert.match(blocked.data.error, /Priority clinical claim/);
  const published = await (await fetch(base + "/api/library?view=published", { headers })).json();
  assert.ok(!published.some((a) => a.slug === draft.data.slug));
  const removed = await fetch(base + "/api/library", {
    method: "PATCH",
    headers,
    body: JSON.stringify({ id: review.data.id, version: review.data.version, action: "delete" }),
  });
  assert.equal(removed.status, 200);
  console.log(
    "End-to-end: draft save, review submission, missing evidence publication block and no reader exposure passed; fixture moved to Trash.",
  );
}

const { editableInlineHtml, editableBlockHtml, citationHtml } =
  await import("../lib/document-editing.ts");
assert.equal(
  editableInlineHtml("**Key clue [1]**"),
  '<strong>Key clue <span class="inline-citation">[1]</span></strong>',
);
assert.match(editableInlineHtml("<img src=x onerror=alert(1)>"), /^&lt;img/);
assert.doesNotMatch(editableInlineHtml("[unsafe](javascript:alert)"), /<a/);
assert.match(
  editableBlockHtml({ id: "list", kind: "list", text: "**Parent**\n  Child qualification [1]" }),
  /<ul><li><strong>Parent<\/strong><ul><li>Child qualification/,
);
assert.equal(editableBlockHtml({ id: "new", kind: "list", text: "" }), "<ul><li><br></li></ul>");
assert.match(
  editableBlockHtml({ id: "detail", kind: "detail", text: "- Mechanism\n  - Exception" }),
  /<ul><li>Mechanism<ul><li>Exception/,
);
assert.throws(() => citationHtml(-1));
console.log(
  "Document editor: formatted text, nested lists, new lists, callouts, citations and HTML escaping passed.",
);
