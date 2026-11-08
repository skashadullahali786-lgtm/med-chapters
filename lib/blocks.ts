export const calloutLabels = {
  pearl: "High-Yield Pearl",
  clinical: "Clinical Correlation",
  trap: "Exam Trap",
  detail: "Detailed explanation",
  key: "Key Concept",
  mnemonic: "Mnemonic",
} as const;
export type CalloutKind = keyof typeof calloutLabels;
const calloutStart = /^>\s*\[!(PEARL|CLINICAL|TRAP|DETAIL|KEY|MNEMONIC)\]\s*$/i;

/** Native, editable original visuals written as fenced text in the Markdown body. */
export const visualKinds = ["flow", "tree"] as const;
export const visualLabels = { flow: "Flowchart", tree: "Classification tree" } as const;

export type BlockKind =
  | "paragraph"
  | "heading"
  | "list"
  | "ordered"
  | "table"
  | "image"
  | (typeof visualKinds)[number]
  | CalloutKind;
export type Block = {
  id: string;
  kind: BlockKind;
  text: string;
  level?: number;
  source?: string;
  caption?: string;
  anchor?: string;
};
export function parseBlocks(body: string): Block[] {
  const lines = body.replace(/\r/g, "").split("\n");
  const blocks: Block[] = [];
  let visible = 0;
  for (let i = 0; i < lines.length;) {
    const line = lines[i];
    if (!line.trim()) {
      i++;
      continue;
    }
    const id = "block-" + blocks.length;
    const anchor = "section-" + visible;
    const heading = /^(#{1,3})\s+(.+)$/.exec(line);
    const image = /^!\[([^\]]*)\]\(([^)]*)\)$/.exec(line.trim());
    if (heading) {
      blocks.push({ id, kind: "heading", text: heading[2], level: heading[1].length, anchor });
      i++;
      visible++;
      continue;
    }
    if (image) {
      blocks.push({ id, kind: "image", text: "", source: image[2], caption: image[1] });
      i++;
      visible++;
      continue;
    }
    const callout = calloutStart.exec(line);
    if (callout) {
      const content: string[] = [];
      i++;
      visible++;
      while (i < lines.length && /^>/.test(lines[i]) && !calloutStart.test(lines[i])) {
        content.push(lines[i].replace(/^> ?/, ""));
        i++;
        visible++;
      }
      blocks.push({ id, kind: callout[1].toLowerCase() as CalloutKind, text: content.join("\n") });
      continue;
    }
    const visual = /^```(flow|tree)/.exec(line);
    if (visual) {
      const steps: string[] = [];
      i++;
      visible++;
      while (i < lines.length && !/^```/.test(lines[i])) {
        // Trees keep their two-space indentation; flow steps are flat.
        if (lines[i].trim()) steps.push(visual[1] === "tree" ? lines[i].trimEnd() : lines[i]);
        i++;
        visible++;
      }
      if (i < lines.length) {
        i++;
        visible++;
      }
      blocks.push({ id, kind: visual[1] as "flow" | "tree", text: steps.join("\n") });
      continue;
    }
    if (line.trim().startsWith("|")) {
      const rows: string[] = [];
      while (i < lines.length && lines[i].trim().startsWith("|")) {
        const value = lines[i].trim().replace(/^\||\|$/g, "");
        if (!/^[\s:|\-]+$/.test(value))
          rows.push(
            value
              .split(/(?<!\\)\|/)
              .map((v) => v.trim().replace(/\\\|/g, "|"))
              .join("\t"),
          );
        i++;
        visible++;
      }
      blocks.push({ id, kind: "table", text: rows.join("\n") });
      continue;
    }
    const list = /^\s*(?:[-*+]|\d+\.)\s+/.test(line);
    if (list) {
      const ordered = /^\s*\d+\./.test(line);
      const items: string[] = [];
      while (i < lines.length) {
        if (/^\s*(?:[-*+]|\d+\.)\s+/.test(lines[i])) {
          items.push(lines[i].replace(/^(\s*)(?:[-*+]|\d+\.)\s+/, "$1"));
          i++;
          visible++;
          continue;
        }
        if (!lines[i].trim()) {
          let next = i + 1;
          while (next < lines.length && !lines[next].trim()) next++;
          if (next < lines.length && /^\s*(?:[-*+]|\d+\.)\s+/.test(lines[next])) {
            i = next;
            continue;
          }
        }
        if (/^\s{2,}\S/.test(lines[i]) && items.length) {
          items[items.length - 1] += " " + lines[i].trim();
          i++;
          visible++;
          continue;
        }
        break;
      }
      blocks.push({ id, kind: ordered ? "ordered" : "list", text: items.join("\n") });
      continue;
    }
    const text: string[] = [line];
    i++;
    visible++;
    while (
      i < lines.length &&
      lines[i].trim() &&
      !/^(#{1,3}\s|\s*[-*+]\s|\s*\d+\.\s|\||!\[|```(?:flow|tree))/.test(lines[i]) &&
      !calloutStart.test(lines[i])
    ) {
      text.push(lines[i]);
      i++;
      visible++;
    }
    blocks.push({ id, kind: "paragraph", text: text.join("\n") });
  }
  return blocks;
}
export function serializeBlocks(blocks: Block[]) {
  return blocks
    .map((block) => {
      if (isCallout(block.kind))
        return (
          "> [!" +
          block.kind.toUpperCase() +
          "]\n" +
          block.text
            .split("\n")
            .map((line) => "> " + line)
            .join("\n")
        );
      if (block.kind === "heading") return "#".repeat(block.level || 2) + " " + block.text;
      if (block.kind === "list" || block.kind === "ordered")
        return block.text
          .split("\n")
          .map(
            (line, i) =>
              (line.match(/^[ \t]*/)?.[0] || "") +
              (block.kind === "ordered" ? `${i + 1}. ` : "- ") +
              line.trimStart(),
          )
          .join("\n");
      if (block.kind === "table") {
        const rows = block.text.split("\n").map((row) => row.split("\t"));
        const columns = Math.max(1, ...rows.map((row) => row.length));
        const format = (row: string[]) =>
          "| " +
          Array.from({ length: columns }, (_, i) => (row[i] || "").replace(/\|/g, "\\|")).join(
            " | ",
          ) +
          " |";
        return [
          format(rows[0] || []),
          format(Array(columns).fill("---")),
          ...rows.slice(1).map(format),
        ].join("\n");
      }
      if (block.kind === "image")
        return `![${(block.caption || "").replace(/[\]\n]/g, "")}](${block.source || ""})`;
      if (block.kind === "flow" || block.kind === "tree")
        return "```" + block.kind + "\n" + block.text + "\n```";
      return block.text;
    })
    .join("\n\n");
}
export function isCallout(kind: BlockKind): kind is CalloutKind {
  return Object.hasOwn(calloutLabels, kind);
}
export function safeImage(source?: string) {
  return !!source && /^\/api\/media\?id=[a-zA-Z0-9-]+$/.test(source);
}
export function safeLink(source: string) {
  return (
    /^https:\/\//.test(source) ||
    /^#[-a-zA-Z0-9]+$/.test(source) ||
    /^\/topic\/[a-z0-9-]+$/.test(source)
  );
}

export type ListItem = { text: string; children: ListItem[] };

export function nestedListItems(text: string): ListItem[] {
  const items: ListItem[] = [];
  const ancestors: Array<{ indent: number; item: ListItem }> = [];
  for (const line of text.split("\n")) {
    if (!line.trim()) continue;
    const indent = (line.match(/^[ \t]*/)?.[0] ?? "").replace(/\t/g, "  ").length;
    while (ancestors.length && ancestors[ancestors.length - 1].indent >= indent) ancestors.pop();
    const item: ListItem = { text: line.trimStart(), children: [] };
    const parent = ancestors[ancestors.length - 1];
    (parent ? parent.item.children : items).push(item);
    if (ancestors.length < 8) ancestors.push({ indent, item });
  }
  return items;
}

export function rapidRecallPlacement(blocks: Block[]) {
  const heading = blocks.findIndex(
    (block) => block.kind === "heading" && /^(?:\d+[.)]\s*)?rapid recall$/i.test(block.text.trim()),
  );
  if (heading < 0) return -1;
  const level = blocks[heading].level ?? 2;
  const next = blocks.findIndex(
    (block, index) => index > heading && block.kind === "heading" && (block.level ?? 2) <= level,
  );
  return (next < 0 ? blocks.length : next) - 1;
}
