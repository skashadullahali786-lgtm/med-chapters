import {
  parseBlocks,
  serializeBlocks,
  nestedListItems,
  isCallout,
  calloutLabels,
  safeLink,
  type Block,
  type ListItem,
} from "./blocks";

const escape = (text: string) =>
  text.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
export function editableInlineHtml(text: string): string {
  return text
    .split(/(\*\*[^*]+\*\*|\*[^*]+\*|\[[^\]]+\]\([^)]+\)|\[\d+\])/g)
    .map((part) => {
      if (/^\[\d+\]$/.test(part)) return `<span class="inline-citation">${part}</span>`;
      const link = /^\[([^\]]+)\]\(([^)]+)\)$/.exec(part);
      if (link && safeLink(link[2])) return `<a href="${escape(link[2])}">${escape(link[1])}</a>`;
      if (part.startsWith("**") && part.endsWith("**"))
        return `<strong>${editableInlineHtml(part.slice(2, -2))}</strong>`;
      if (part.startsWith("*") && part.endsWith("*"))
        return `<em>${editableInlineHtml(part.slice(1, -1))}</em>`;
      return escape(part);
    })
    .join("");
}
function listHtml(items: ListItem[], tag: "ul" | "ol"): string {
  if (!items.length) return `<${tag}><li><br></li></${tag}>`;
  return `<${tag}>${items.map((item) => `<li>${editableInlineHtml(item.text)}${item.children.length ? listHtml(item.children, tag) : ""}</li>`).join("")}</${tag}>`;
}
export function editableBlockHtml(block: Block): string {
  if (block.kind === "list" || block.kind === "ordered")
    return listHtml(nestedListItems(block.text), block.kind === "list" ? "ul" : "ol");
  if (block.kind === "tree" || block.kind === "algorithm")
    return listHtml(nestedListItems(block.text.replace(/^(\s*)[-*+]\s+/gm, "$1")), "ul");
  if (block.kind === "flow")
    return `<ol>${block.text
      .split("\n")
      .map((step) => `<li>${editableInlineHtml(step)}</li>`)
      .join("")}</ol>`;
  if (isCallout(block.kind))
    return parseBlocks(block.text)
      .map((item) => {
        if (item.kind === "heading") return `<h3>${editableInlineHtml(item.text)}</h3>`;
        if (
          ["table", "image", "flow", "tree", "diagram", "case", "algorithm"].includes(item.kind) ||
          isCallout(item.kind)
        )
          return "<div>" + escape(serializeBlocks([item])).replace(/\n/g, "<br>") + "</div>";
        return editableBlockHtml(item);
      })
      .join("");
  return editableInlineHtml(block.text).replace(/\n/g, "<br>");
}

function inlineMarkdown(node: Node): string {
  if (node.nodeType === 3) return (node.textContent ?? "").replace(/\u00a0/g, " ");
  if (node.nodeType !== 1) return "";
  const element = node as HTMLElement;
  const tag = element.tagName.toLowerCase();
  if (["script", "style", "iframe", "object", "img"].includes(tag)) return "";
  if (tag === "br") return "\n";
  const text = Array.from(element.childNodes).map(inlineMarkdown).join("");
  if (["strong", "b"].includes(tag)) return text.trim() ? `**${text}**` : text;
  if (["em", "i"].includes(tag)) return text.trim() ? `*${text}*` : text;
  if (tag === "a" && safeLink(element.getAttribute("href") ?? ""))
    return `[${text}](${element.getAttribute("href")})`;
  if (["p", "div"].includes(tag)) return "\n" + text + "\n";
  return text;
}
function listMarkdown(root: Element, depth = 0): string[] {
  const lines: string[] = [];
  for (const child of Array.from(root.children)) {
    if (["UL", "OL"].includes(child.tagName)) {
      lines.push(...listMarkdown(child, depth + 1));
      continue;
    }
    if (child.tagName !== "LI") continue;
    const own = Array.from(child.childNodes)
      .filter((node) => !(node.nodeType === 1 && ["UL", "OL"].includes((node as Element).tagName)))
      .map(inlineMarkdown)
      .join("")
      .replace(/^\n+|\n+$/g, "");
    for (const line of own.split("\n")) lines.push("  ".repeat(depth) + line);
    for (const nested of Array.from(child.children).filter((node) =>
      ["UL", "OL"].includes(node.tagName),
    ))
      lines.push(...listMarkdown(nested, depth + 1));
  }
  return lines;
}
export function editableText(root: HTMLElement, kind: Block["kind"]): string {
  if (
    kind === "list" ||
    kind === "ordered" ||
    kind === "flow" ||
    kind === "tree" ||
    kind === "algorithm"
  ) {
    return Array.from(root.childNodes)
      .flatMap((node) =>
        node.nodeType === 1 && ["UL", "OL"].includes((node as Element).tagName)
          ? listMarkdown(node as Element)
          : inlineMarkdown(node).trimEnd().split("\n"),
      )
      .join("\n")
      .trimEnd()
      .replace(/^\n+/, "");
  }
  if (isCallout(kind)) {
    const parts: string[] = [];
    let inline: Node[] = [];
    const flush = () => {
      const text = inline.map(inlineMarkdown).join("").trimEnd();
      if (text) parts.push(text);
      inline = [];
    };
    for (const node of Array.from(root.childNodes)) {
      if (node.nodeType === 1) {
        const element = node as HTMLElement;
        if (["UL", "OL"].includes(element.tagName)) {
          flush();
          parts.push(
            listMarkdown(element)
              .map((line) => (line.match(/^\s*/)?.[0] ?? "") + "- " + line.trimStart())
              .join("\n"),
          );
          continue;
        }
        if (/^H[1-6]$/.test(element.tagName)) {
          flush();
          parts.push("### " + inlineMarkdown(node).trimEnd());
          continue;
        }
        if (["P", "DIV"].includes(element.tagName)) {
          flush();
          const text = inlineMarkdown(node).replace(/^\n+|\n+$/g, "");
          if (text) parts.push(text);
          continue;
        }
      }
      inline.push(node);
    }
    flush();
    return parts.join("\n\n");
  }
  return Array.from(root.childNodes).map(inlineMarkdown).join("").trimEnd().replace(/^\n+/, "");
}
export function citationHtml(number: number) {
  if (!Number.isSafeInteger(number) || number < 1) throw new Error("Invalid citation");
  return `<span class="inline-citation">[${number}]</span>`;
}
export { calloutLabels };
