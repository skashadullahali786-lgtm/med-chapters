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

const { parseBlocks, nestedListItems, serializeBlocks } = await import("../lib/blocks.ts");
const { parseArticleImport, parseMarkdownArticle } = await import("../lib/article-import.ts");
const { offlineDocument } = await import("../lib/offline.ts");
const { seed } = await import("../lib/content.ts");

const markdown = [
  "## Core concept",
  "",
  "- **Parent** [1]",
  "  - Child",
  "    - Grandchild",
  "- Sibling",
  "",
  "### Comparison",
  "",
  "| Feature | Finding |",
  "| --- | --- |",
  "| Shape | **Round** |",
  "",
  "> [!PEARL]",
  "> **Key distinction** [1]",
  "",
  "> [!CLINICAL]",
  "> Correlation",
  "",
  "> [!TRAP]",
  "> Common mix-up",
].join("\n");
const article = parseArticleImport(
  JSON.stringify({ schemaVersion: 1, article: { ...seed, body: markdown } }),
);
assert.equal(article.formattingPreference, "compact_high_yield");
assert.equal(article.body, markdown);
assert.equal(parseMarkdownArticle(markdown).body, markdown);
const blocks = parseBlocks(article.body);
assert.deepEqual(
  blocks.map((block) => block.kind),
  ["heading", "list", "heading", "table", "pearl", "clinical", "trap"],
);
assert.equal(serializeBlocks(blocks), markdown);
assert.deepEqual(nestedListItems(blocks[1].text), [
  {
    text: "**Parent** [1]",
    children: [{ text: "Child", children: [{ text: "Grandchild", children: [] }] }],
  },
  { text: "Sibling", children: [] },
]);
assert.equal(parseBlocks("Intro\n  - Indented")[1].kind, "list");
const html = offlineDocument(article);
assert.match(html, /<h3>Comparison<\/h3>/);
assert.match(html, /<table><thead><tr><th>Feature<\/th><th>Finding<\/th>/);
assert.match(html, /<td><strong>Round<\/strong><\/td>/);
assert.match(html, /<li><strong>Parent<\/strong><ul><li>Child<ul><li>Grandchild/);
assert.doesNotMatch(html, /\[1\]|href="#reference-1"/);
assert.match(html, /<aside><strong>High-Yield Pearl<\/strong>/);
assert.match(html, /<aside><strong>Clinical Correlation<\/strong>/);
assert.match(html, /<aside><strong>Exam Trap<\/strong>/);
assert.match(html, /name="viewport" content="width=device-width, initial-scale=1"/);
// Downloaded copies carry the site watermark and the reader who downloaded them.
const stamped = offlineDocument(article, {}, "", "Dr Reader · reader@example.com");
assert.match(stamped, /class="wm"[^>]*><span>medchapters\.in<\/span>/);
assert.match(stamped, /Downloaded by Dr Reader · reader@example\.com/);
assert.doesNotMatch(offlineDocument(article), /Downloaded by/);
console.log(
  "Compact notes import, visual editor round-trip, comparison table, citations and offline export passed.",
);

const legacyRecall = offlineDocument({
  ...seed,
  body: "## Rapid Recall\n\n- Original note.\n\n### Exception\n\nPreserve this qualifier.\n\n## Next section",
  pearls: ["Additional recall fact."],
});
assert.equal((legacyRecall.match(/<h2>rapid recall<\/h2>/gi) ?? []).length, 1);
assert.match(
  legacyRecall,
  /Preserve this qualifier\.<\/p><section id="recall"><ul><li>Additional recall fact\./,
);
assert.ok(legacyRecall.indexOf("Additional recall fact.") < legacyRecall.indexOf("Next section"));

// Several image lines with no blank line between them form one tile and round-trip unchanged.
{
  const {
    parseBlocks: parse,
    serializeBlocks: serialize,
    tileImages,
  } = await import("../lib/blocks.ts");
  const tileBody =
    '![Otoscopy](/api/media?id=00000000-0000-4000-8000-000000000001 "Original illustration")\n![Tympanic membrane](/api/media?id=00000000-0000-4000-8000-000000000002 "Original illustration")\n\n![Single](/api/media?id=00000000-0000-4000-8000-000000000003 "Original illustration")';
  const tiles = parse(tileBody);
  assert.equal(tiles.length, 2);
  assert.equal(tileImages(tiles[0]).length, 2);
  assert.equal(tileImages(tiles[0])[1].caption, "Tympanic membrane");
  assert.equal(tileImages(tiles[1]).length, 1);
  assert.equal(serialize(tiles), tileBody);
  console.log("Photo tiles: multi-photo parsing and round-trip passed.");
}
