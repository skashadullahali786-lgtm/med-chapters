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
export const visualLabels = {
  flow: "Flowchart",
  tree: "Classification tree",
  diagram: "Labelled diagram",
  case: "Clinical case",
  algorithm: "Clickable algorithm",
} as const;

/** Fenced blocks with structured text: labelled diagrams and stepwise clinical cases. */
export const fencedKinds = ["flow", "tree", "diagram", "case", "algorithm"] as const;
export type FencedKind = (typeof fencedKinds)[number];

export type BlockKind =
  "paragraph" | "heading" | "list" | "ordered" | "table" | "image" | FencedKind | CalloutKind;
export type Block = {
  id: string;
  kind: BlockKind;
  text: string;
  level?: number;
  source?: string;
  caption?: string;
  /** Image source and licence, e.g. "Original illustration" or "Wikimedia Commons · CC BY 4.0". */
  credit?: string;
  /** More photos shown in the same image tile (consecutive image lines in the Markdown). */
  extra?: ImageItem[];
  anchor?: string;
};
export type ImageItem = { source: string; caption: string; credit?: string };
const imageLine = /^!\[([^\]]*)\]\((\S*?)(?:\s+"([^"]*)")?\)$/;
const imageItem = (match: RegExpExecArray): ImageItem => ({
  source: match[2],
  caption: match[1],
  ...(match[3]?.trim() ? { credit: match[3].trim() } : {}),
});
/** Every photo in an image tile, first one included. */
export function tileImages(block: Block): ImageItem[] {
  if (block.kind !== "image") return [];
  return [
    {
      source: block.source || "",
      caption: block.caption || "",
      ...(block.credit ? { credit: block.credit } : {}),
    },
    ...(block.extra ?? []),
  ];
}
const imageMarkdown = (item: ImageItem) => {
  const credit = (item.credit || "").replace(/["\n]/g, "").trim();
  return `![${(item.caption || "").replace(/[\]\n]/g, "")}](${item.source || ""}${credit ? ` "${credit}"` : ""})`;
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
    const image = imageLine.exec(line.trim());
    if (heading) {
      blocks.push({ id, kind: "heading", text: heading[2], level: heading[1].length, anchor });
      i++;
      visible++;
      continue;
    }
    if (image) {
      // Image lines with no blank line between them form one tile of several photos.
      const extra: ImageItem[] = [];
      let next: RegExpExecArray | null;
      while (i + 1 < lines.length && (next = imageLine.exec(lines[i + 1].trim()))) {
        extra.push(imageItem(next));
        i++;
      }
      blocks.push({
        id,
        kind: "image",
        text: "",
        source: image[2],
        caption: image[1],
        ...(image[3]?.trim() ? { credit: image[3].trim() } : {}),
        ...(extra.length ? { extra } : {}),
      });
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
    const visual = /^```(flow|tree|diagram|case|algorithm)/.exec(line);
    if (visual) {
      const kind = visual[1] as FencedKind;
      const steps: string[] = [];
      i++;
      visible++;
      while (i < lines.length && !/^```/.test(lines[i])) {
        // Trees keep indentation; cases keep blank lines between steps; flow steps are flat.
        if (kind === "case") steps.push(lines[i].trimEnd());
        else if (lines[i].trim())
          steps.push(
            kind === "tree" || kind === "algorithm"
              ? lines[i].trimEnd()
              : kind === "diagram"
                ? lines[i].trim()
                : lines[i],
          );
        i++;
        visible++;
      }
      if (i < lines.length) {
        i++;
        visible++;
      }
      while (steps.length && !steps[0].trim()) steps.shift();
      while (steps.length && !steps.at(-1)!.trim()) steps.pop();
      blocks.push({ id, kind, text: steps.join("\n") });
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
      !/^(#{1,3}\s|\s*[-*+]\s|\s*\d+\.\s|\||!\[|```(?:flow|tree|diagram|case|algorithm))/.test(
        lines[i],
      ) &&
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
      if (block.kind === "image") return tileImages(block).map(imageMarkdown).join("\n");
      if ((fencedKinds as readonly string[]).includes(block.kind))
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
    /^\/topic\/[a-z0-9-]+$/.test(source) ||
    /^\/tools\/[a-z0-9-]+$/.test(source)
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
