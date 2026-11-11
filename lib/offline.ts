import { brandName, brandTagline, siteUrl } from "./brand";
import type { Article } from "./content";
import { parseDiagram } from "./diagram";
import { parseCase } from "./clinical-case";
import {
  parseBlocks,
  nestedListItems,
  rapidRecallPlacement,
  isCallout,
  calloutLabels,
  safeImage,
  safeLink,
  tileImages,
  type ListItem,
} from "./blocks";
export const escapeHtml = (text: string) =>
  text
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
export function offlineDocument(
  article: Article,
  images: Record<string, string> = {},
  diagram = "",
  /** Who downloaded it ("Name · email"), shown in the footer of every printed page. */
  owner = "",
) {
  const h = escapeHtml;
  function inline(text: string): string {
    // Citation marks are left out of the text; the sources are listed under References.
    return text
      .replace(/[ \t]*\[\d+(?:\s*[,–-]\s*\d+)*\](?!\()/g, "")
      .split(
        /(\[\[[a-z0-9-]+(?:\|[^\]\n]{1,80})?\]\]|\*\*[^*]+\*\*|\*[^*]+\*|\[[^\]]+\]\([^)]+\))/g,
      )
      .map((part) => {
        // Offline files cannot follow site links; show the topic label as text.
        const topic = /^\[\[([a-z0-9-]+)(?:\|([^\]\n]+))?\]\]$/.exec(part);
        if (topic) return `<em>${h(topic[2]?.trim() || topic[1].replace(/-/g, " "))}</em>`;
        const link = /^\[([^\]]+)\]\(([^)]+)\)$/.exec(part);
        if (link && safeLink(link[2]) && !link[2].startsWith("/"))
          return `<a href="${h(link[2])}">${h(link[1])}</a>`;
        if (part.startsWith("**") && part.endsWith("**"))
          return `<strong>${inline(part.slice(2, -2))}</strong>`;
        if (part.startsWith("*") && part.endsWith("*"))
          return `<em>${inline(part.slice(1, -1))}</em>`;
        return h(part);
      })
      .join("");
  }
  const image = (data: string, caption: string) =>
    /^data:image\/(png|jpeg|webp|svg\+xml)[;,]/.test(data)
      ? `<figure><img src="${h(data)}" alt="${h(caption)}"><figcaption>${h(caption)}</figcaption></figure>`
      : "";
  function list(items: ListItem[], tag: "ul" | "ol"): string {
    return `<${tag}>${items.map((item) => `<li>${inline(item.text)}${item.children.length ? list(item.children, tag) : ""}</li>`).join("")}</${tag}>`;
  }
  const blocks = parseBlocks(article.body);
  const recallAfter = article.pearls.length ? rapidRecallPlacement(blocks) : -1;
  const recall = article.pearls.length
    ? `<section id="recall">${recallAfter < 0 ? "<h2>Rapid recall</h2>" : ""}<ul>${article.pearls.map((pearl) => `<li>${inline(pearl)}</li>`).join("")}</ul></section>`
    : "";
  function renderBlock(block: (typeof blocks)[number]): string {
    if (block.kind === "heading") {
      const tag = block.level === 3 ? "h3" : "h2";
      return `<${tag}>${inline(block.text)}</${tag}>`;
    }
    if (block.kind === "table") {
      const rows = block.text.split("\n").map((row) => row.split("\t"));
      return `<table><thead><tr>${rows[0].map((cell) => `<th>${inline(cell)}</th>`).join("")}</tr></thead><tbody>${rows
        .slice(1)
        .map((row) => `<tr>${row.map((cell) => `<td>${inline(cell)}</td>`).join("")}</tr>`)
        .join("")}</tbody></table>`;
    }
    if (block.kind === "list" || block.kind === "ordered")
      return list(nestedListItems(block.text), block.kind === "list" ? "ul" : "ol");
    if (isCallout(block.kind))
      return `<aside><strong>${calloutLabels[block.kind]}</strong>${parseBlocks(block.text).map(renderBlock).join("")}</aside>`;
    if (block.kind === "diagram") {
      const labelled = parseDiagram(block.text);
      const data = images[labelled.image] || "";
      const markers = labelled.points
        .map(
          (point, index) =>
            `<span class="mk" style="left:${point.x}%;top:${point.y}%">${index + 1}</span>`,
        )
        .join("");
      const legend = labelled.points.map((point) => `<li>${inline(point.label)}</li>`).join("");
      const picture = /^data:image\/(png|jpeg|webp)[;,]/.test(data)
        ? `<div class="lbl"><img src="${h(data)}" alt="${h(labelled.caption || "Labelled diagram")}">${markers}</div>`
        : `<p>${h(labelled.caption || "Labelled diagram")}: image unavailable</p>`;
      return `<figure>${picture}<figcaption>${h(labelled.caption)}${labelled.credit ? ` · ${h(labelled.credit)}` : ""}</figcaption><ol>${legend}</ol></figure>`;
    }
    if (block.kind === "case") {
      const clinical = parseCase(block.text);
      return `<section class="case"><strong>Clinical case</strong>${clinical.scenario
        .split(/\n{2,}/)
        .filter(Boolean)
        .map((paragraph) => `<p>${inline(paragraph)}</p>`)
        .join("")}<ol>${clinical.steps
        .map(
          (step) =>
            `<li><details><summary>${inline(step.question)}</summary>${step.answer
              .split("\n")
              .map((line) => `<p>${inline(line)}</p>`)
              .join("")}</details></li>`,
        )
        .join("")}</ol></section>`;
    }
    if (block.kind === "algorithm")
      return `<div class="tree"><strong>Algorithm</strong>${list(nestedListItems(block.text), "ul")}</div>`;
    if (block.kind === "tree")
      return `<div class="tree">${list(nestedListItems(block.text.replace(/^(\s*)[-*+]\s+/gm, "$1")), "ul")}</div>`;
    if (block.kind === "flow")
      return `<ol>${block.text
        .split("\n")
        .map((item) => `<li>${inline(item)}</li>`)
        .join("")}</ol>`;
    if (block.kind === "image")
      return tileImages(block)
        .map(
          (item) =>
            image(
              images[item.source] || "",
              [item.caption || "Illustration", item.credit].filter(Boolean).join(" · "),
            ) || `<p>${h(item.caption || "Image unavailable")}</p>`,
        )
        .join("");
    return `<p>${inline(block.text)}</p>`;
  }
  const body = blocks
    .map((block, index) => renderBlock(block) + (index === recallAfter ? recall : ""))
    .join("");
  const references = article.references
    .map(
      (item, index) =>
        `<li id="reference-${index + 1}">${/^https:\/\//.test(item.url) ? `<a href="${h(item.url)}">${h(item.title)}</a>` : h(item.title)}</li>`,
    )
    .join("");
  return `<!doctype html><html lang="en"><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><meta http-equiv="Content-Security-Policy" content="default-src 'none'; img-src data:; style-src 'unsafe-inline'; base-uri 'none'; form-action 'none'"><title>${h(article.title)} · ${h(brandName)}</title><style>html{color-scheme:light dark}body{margin:0;font:17px/1.75 system-ui,sans-serif}main{max-width:900px;margin:auto;padding:30px 24px 60px}h1,h2{line-height:1.25}a{color:inherit;text-underline-offset:4px}table{border-collapse:collapse;width:100%}th,td{border:1px solid #8886;padding:8px;text-align:left}figure{margin:24px 0}img{display:block;max-width:100%;height:auto;max-height:65vh}figcaption,small{font-size:.85em}li{margin:4px 0}aside{margin:12px 0;padding:8px 12px;border-inline-start:3px solid #5a8470}aside p{margin:4px 0;white-space:pre-line}.tree{margin:16px 0;padding:10px 14px;border:1px solid #8886;border-radius:8px}.tree ul{list-style:none;margin:0;padding-inline-start:16px;border-inline-start:1px solid #8886}.tree>ul{border:0;padding:0}.lbl{position:relative;display:inline-block}.mk{position:absolute;transform:translate(-50%,-50%);min-width:22px;height:22px;border-radius:11px;background:#1f4d38;color:#fff;font:600 12px/22px system-ui;text-align:center}.case{margin:16px 0;padding:10px 14px;border:1px solid #8886;border-radius:8px}summary{cursor:pointer;font-weight:600}.wm{position:fixed;inset:0;display:grid;place-items:center;pointer-events:none;z-index:9}.wm span{transform:rotate(-30deg);font:700 72px system-ui,sans-serif;color:#32634c;opacity:.1;white-space:nowrap}.owner{margin-top:40px;padding-top:10px;border-top:1px solid #8886;font-size:12px;opacity:.75}@media print{.owner{position:fixed;bottom:0;left:0;right:0;margin:0;padding:4px 0;background:#fff;text-align:center}main{padding-bottom:40px}}</style><div class="wm" aria-hidden="true"><span>${h(siteUrl.replace("https://", ""))}</span></div><main><small>${h(brandName)} · ${h(article.subject)} / ${h(article.system)}${article.status === "sample" ? " · Sample · unreviewed" : ""}</small><h1>${h(article.title)}</h1><small>${h(brandTagline)}</small><p>${h(article.summary)}</p>${image(diagram, "Pinna · schematic, not to scale")}${body}${recallAfter < 0 ? recall : ""}${references ? `<h2>References</h2><ol>${references}</ol>` : ""}<p class="owner">${owner ? "Downloaded by " + h(owner) + " · " : ""}${h(siteUrl.replace("https://", ""))} · For personal study only; do not share or resell.</p></main></html>`;
}
export async function downloadNotes(article: Article, svg?: SVGSVGElement | null, owner = "") {
  const images: Record<string, string> = {};
  const sources = [
    ...new Set(
      parseBlocks(article.body).flatMap((block) =>
        block.kind === "image"
          ? tileImages(block).flatMap((item) => (safeImage(item.source) ? [item.source] : []))
          : block.kind === "diagram" && safeImage(parseDiagram(block.text).image)
            ? [parseDiagram(block.text).image]
            : [],
      ),
    ),
  ];
  let total = 0;
  for (const source of sources) {
    const result = await fetch(source);
    if (!result.ok) throw Error("An illustration could not be downloaded.");
    const blob = await result.blob();
    total += blob.size;
    if (total > 24 * 1024 * 1024) throw Error("Offline images exceed 24 MB.");
    images[source] = await new Promise<string>((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = () => resolve(String(reader.result));
      reader.onerror = reject;
      reader.readAsDataURL(blob);
    });
  }
  const copy = svg?.cloneNode(true) as SVGSVGElement | undefined;
  copy?.querySelectorAll("text[data-landmark]").forEach((label) => {
    label.textContent = label.getAttribute("data-landmark");
  });
  const diagram = copy
    ? "data:image/svg+xml," + encodeURIComponent(new XMLSerializer().serializeToString(copy))
    : "";
  const url = URL.createObjectURL(
    new Blob([offlineDocument(article, images, diagram, owner)], {
      type: "text/html;charset=utf-8",
    }),
  );
  const link = document.createElement("a");
  link.href = url;
  link.download = article.slug + "-notes.html";
  document.body.appendChild(link);
  link.click();
  link.remove();
  setTimeout(() => URL.revokeObjectURL(url), 60000);
}
