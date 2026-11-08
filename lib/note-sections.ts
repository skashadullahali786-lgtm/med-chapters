import type { Block } from "./blocks";

export function noteSections(blocks: Block[]) {
  const sections: Array<{
    heading?: Block;
    start: number;
    number: number;
    entries: Array<{ block: Block; index: number }>;
  }> = [];
  let number = 0;
  blocks.forEach((block, index) => {
    if (block.kind === "heading" && block.level !== 3) {
      sections.push({ heading: block, start: index, number: ++number, entries: [] });
    } else {
      if (!sections.length) sections.push({ start: index, number: 0, entries: [] });
      sections[sections.length - 1].entries.push({ block, index });
    }
  });
  return sections;
}
