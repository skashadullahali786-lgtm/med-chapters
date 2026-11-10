// Structured-notes regressions: native visuals, new callouts, teaching blueprints and advisories.
import assert from "node:assert/strict";
import { registerHooks } from "node:module";

registerHooks({
  resolve(specifier, context, nextResolve) {
    const internal =
      /^\.\/(blocks|brand|content|note-format|topic-blueprints|diagram|clinical-case|algorithm|topic-links|revision-sheet)$/.test(
        specifier,
      ) && context.parentURL?.includes("/lib/");
    return nextResolve(internal ? specifier + ".ts" : specifier, context);
  },
});

const { parseBlocks, serializeBlocks, calloutLabels } = await import("../lib/blocks.ts");
const { offlineDocument } = await import("../lib/offline.ts");
const { articleReviewFindings } = await import("../lib/article-import.ts");
const { editableText, editableBlockHtml } = await import("../lib/document-editing.ts");
const { blueprints, detectTopicType, resolveTopicType, blueprintPrompt, topicTypeOptions } =
  await import("../lib/topic-blueprints.ts");
const { revisionNoteFormat } = await import("../lib/note-format.ts");
const { seed } = await import("../lib/content.ts");

// 1. Classification tree: parsed as its own block, indentation kept, Markdown round-trips exactly.
const tree = ["```tree", "Root concept", "  Type A", "    Feature [1]", "  Type B", "```"].join(
  "\n",
);
const body = [
  "## 1. Overview",
  "",
  "> [!KEY]",
  "> - First must-know point [1]",
  "",
  "## 2. Classification",
  "",
  tree,
  "",
  "> [!MNEMONIC]",
  "> Original memory aid",
].join("\n");
const blocks = parseBlocks(body);
assert.deepEqual(
  blocks.map((block) => block.kind),
  ["heading", "key", "heading", "tree", "mnemonic"],
);
assert.equal(blocks[3].text, "Root concept\n  Type A\n    Feature [1]\n  Type B");
assert.equal(serializeBlocks(blocks), body);
assert.equal(calloutLabels.key, "Key Concept");
assert.equal(calloutLabels.mnemonic, "Mnemonic");

// Legacy flow fences, including suffixed ones, still parse as flowcharts.
assert.equal(parseBlocks("```flowchart\nA\nB\n```")[0].kind, "flow");
assert.equal(parseBlocks("```flow\nA\nB\n```")[0].text, "A\nB");
// A paragraph stops at a tree fence instead of swallowing it.
assert.deepEqual(
  parseBlocks("Intro line\n```tree\nRoot\n  Child\n```").map((block) => block.kind),
  ["paragraph", "tree"],
);
// Bulleted tree lines are accepted.
assert.equal(parseBlocks("```tree\n- Root\n  - Child\n```")[0].kind, "tree");

// 2. Document editor: a tree edits as a nested list and converts back to indented lines.
const html = editableBlockHtml(blocks[3]);
assert.match(
  html,
  /^<ul><li>Root concept<ul><li>Type A<ul><li>Feature <span class="inline-citation">\[1\]<\/span><\/li><\/ul><\/li><li>Type B/,
);
const text = (value) => ({ nodeType: 3, textContent: value });
const el = (tag, children = []) => ({
  nodeType: 1,
  tagName: tag.toUpperCase(),
  childNodes: children,
  children: children.filter((child) => child.nodeType === 1),
  getAttribute: () => null,
});
const dom = el("div", [
  el("ul", [el("li", [text("Root"), el("ul", [el("li", [text("Child")])])])]),
]);
assert.equal(editableText(dom, "tree"), "Root\n  Child");

// 3. Offline download draws the tree and the new callouts.
const offline = offlineDocument({ ...seed, body }, {});
assert.match(offline, /<div class="tree"><ul><li>Root concept/);
assert.match(offline, /<strong>Key Concept<\/strong>/);
assert.match(offline, /<strong>Mnemonic<\/strong>/);

// 4. Topic-type detection for the reference topics and common false positives.
assert.equal(detectTopicType("Pathology", "Tuberculosis"), "disease");
assert.equal(detectTopicType("Pathology", "Cellular injury"), "process");
assert.equal(detectTopicType("Medicine", "Nephrotic syndrome"), "syndrome");
assert.equal(detectTopicType("Medicine", "Teratoma"), "neoplasm");
assert.equal(detectTopicType("Ophthalmology", "Glaucoma"), "disease");
assert.equal(detectTopicType("Pathology", "Granuloma"), "disease");
assert.equal(detectTopicType("Paediatrics", "Approach to a child with fever"), "approach");
assert.equal(detectTopicType("Pharmacology", "Beta blockers"), "drug");
assert.equal(resolveTopicType("Medicine", "Teratoma", "Drug / drug class"), "drug");
assert.equal(resolveTopicType("Medicine", "Teratoma", "Auto"), "neoplasm");
assert.equal(topicTypeOptions[0], "Auto");

// Every blueprint opens with an overview and ends with exam focus.
for (const [key, blueprint] of Object.entries(blueprints)) {
  assert.equal(blueprint.sections[0].heading, "Overview", key);
  assert.equal(blueprint.sections.at(-1).heading, "Exam focus", key);
  assert(
    blueprint.sections.some((section) => section.visual === "tree"),
    key + " has a tree",
  );
}
const prompt = blueprintPrompt("neoplasm", "Medicine", "Teratoma");
assert.match(prompt, /1\. Overview/);
assert.match(prompt, /```tree classification/);
assert.match(prompt, /never invent content/);
assert.match(revisionNoteFormat, /> \[!KEY\]/);
assert.match(revisionNoteFormat, /```tree/);
assert.match(revisionNoteFormat, /all\/none of the above/);

// 5. Advisories: Key Concept box, classification visuals, weak MCQ options, blueprint sequence.
const plain = {
  ...seed,
  body: "## 1. Classification\n\n- Type A [1]\n- Type B [1]",
  mcqs: seed.mcqs.map((question, index) =>
    index === 0 ? { ...question, options: ["A", "B", "C", "All of the above"] } : question,
  ),
};
const findings = articleReviewFindings(plain).map((finding) => finding.message);
assert(findings.some((message) => message.includes("Key Concept box")));
assert(
  findings.some((message) => message.includes("classification tree or table for: Classification")),
);
assert(findings.some((message) => message.includes("all/none of the above")));
assert(findings.some((message) => message.startsWith("Suggested teaching sequence")));
const structured = articleReviewFindings({ ...seed, body }).map((finding) => finding.message);
assert(!structured.some((message) => message.includes("Key Concept box")));
assert(!structured.some((message) => message.includes("classification tree or table")));

// Only the teaching sequence is suggested (no competing subject outline), and a section's bold
// takeaway line is not counted as an uncited block.
const takeawayOnly = articleReviewFindings({
  ...seed,
  body: "## 1. Overview\n**Core idea in one line.**\n\n- Cited point [1]",
}).map((finding) => finding.message);
assert(!takeawayOnly.some((message) => message.startsWith("Subject/topic structure")));
const uncitedAdvice = (messages) =>
  messages.some((message) => /have no citation|has no citation/.test(message));
assert(!uncitedAdvice(takeawayOnly));
// Only high-risk lines need a citation: an uncited explanation is fine, an uncited dose is not.
const explanationOnly = articleReviewFindings({
  ...seed,
  body: "## 1. Overview\n- The lesion forms because of step one, then step two.",
}).map((finding) => finding.message);
assert(!uncitedAdvice(explanationOnly));
const uncitedDose = articleReviewFindings({
  ...seed,
  body: "## 4. Management\n- Give amoxicillin 40 mg/kg/day for 5 days\n- First-line test is X [1]",
}).map((finding) => finding.message);
assert(uncitedDose.some((message) => message.startsWith("1 line with a dose")));
assert.match(revisionNoteFormat, /Cite selectively/);
assert.match(revisionNoteFormat, /Never put citation marks/);
const citedTree = articleReviewFindings({
  ...seed,
  body: "## 2. Classification\n- Types are listed below [1]\n\n```tree\n- Root [1]\n  - Child\n```",
}).map((finding) => finding.message);
assert(citedTree.some((message) => message.startsWith("Remove citation marks from trees")));

console.log(
  "Structured notes: tree and callout round-trips, editor and offline rendering, topic blueprints, prompt rules and advisories passed.",
);
