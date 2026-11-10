import { parseBlocks, serializeBlocks, type Block } from "./blocks";
import type { Article } from "./content";

/*
 * One-page quick-revision sheet, assembled from what the topic already contains:
 * each section's bold takeaway line, Key Concept / Pearl / Clinical / Trap / Mnemonic
 * boxes, tables, trees, flowcharts and labelled diagrams, then Rapid Recall and question takeaways.
 * Nothing is generated or summarised; supplementary DETAIL boxes are left out.
 */

const kept = new Set<Block["kind"]>([
  "key",
  "pearl",
  "clinical",
  "trap",
  "mnemonic",
  "table",
  "tree",
  "flow",
  "diagram",
  "algorithm",
]);
const takeaway = /^\*\*[^*\n].*\*\*[.:]?$/;

export function revisionSheetMarkdown(article: Article): string {
  const blocks = parseBlocks(article.body);
  const output: Block[] = [];
  let section: Block | null = null;
  let subsection: Block | null = null;
  let sectionHasContent = false;
  let firstInSection = false;
  const push = (block: Block) => {
    if (section && !sectionHasContent) output.push(section);
    if (subsection) output.push(subsection);
    sectionHasContent = true;
    subsection = null;
    output.push(block);
  };
  for (const block of blocks) {
    if (block.kind === "heading") {
      if ((block.level ?? 2) <= 2) {
        section = { ...block, level: 2 };
        sectionHasContent = false;
        subsection = null;
        firstInSection = true;
      } else subsection = { ...block, level: 3 };
      continue;
    }
    if (firstInSection && block.kind === "paragraph" && takeaway.test(block.text.trim()))
      push(block);
    else if (kept.has(block.kind)) push(block);
    firstInSection = false;
  }
  let markdown = serializeBlocks(output);
  if (article.pearls.length)
    markdown += `\n\n## Rapid recall\n\n${article.pearls.map((pearl) => "- " + pearl).join("\n")}`;
  const takeaways = article.mcqs.map((question) => question.takeaway.trim()).filter(Boolean);
  if (takeaways.length)
    markdown += `\n\n## Question takeaways\n\n${takeaways.map((item) => "- " + item).join("\n")}`;
  return markdown.trim();
}
