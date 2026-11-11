import { parseBlocks } from "./blocks";

export type SearchHit = {
  slug: string;
  title: string;
  heading: string;
  anchor: string;
  /** The matching line split into plain and matched parts, for safe highlighting. */
  parts: { text: string; hit: boolean }[];
};

const plain = (text: string) =>
  text
    .replace(/!\[[^\]]*\]\([^)]*\)/g, "")
    .replace(
      /\[\[([a-z0-9-]+)(?:\|([^\]]+))?\]\]/g,
      (_, slug, label) => label ?? slug.replace(/-/g, " "),
    )
    .replace(/\[([^\]]+)\]\([^)]+\)/g, "$1")
    .replace(/[ \t]*\[\d+(?:\s*[,–-]\s*\d+)*\]/g, "")
    .replace(/^[>\s-]*(?:\d+\.\s+)?/, "")
    .replace(/\*\*|__|`|^\|+|\|+$/g, "")
    .replace(/\s*\|\s*/g, " · ")
    .trim();

const escape = (text: string) => text.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

/**
 * Lines inside chapters that contain every word of the query (3+ letters), with the section
 * they sit in, so a search can open the chapter at the right place.
 */
export function searchInside(
  chapters: { slug: string; title: string; body: string }[],
  query: string,
  limit = 8,
): SearchHit[] {
  const words = query
    .toLowerCase()
    .split(/\s+/)
    .filter((word) => word.length >= 3);
  if (!words.length) return [];
  const pattern = new RegExp("(" + words.map(escape).join("|") + ")", "gi");
  const hits: SearchHit[] = [];
  for (const chapter of chapters) {
    let heading = "";
    let anchor = "";
    let perChapter = 0;
    for (const block of parseBlocks(chapter.body)) {
      if (block.kind === "heading") {
        heading = block.text;
        anchor = block.anchor ?? "";
        continue;
      }
      for (const raw of block.text.split("\n")) {
        const line = plain(raw);
        const lower = line.toLowerCase();
        if (line.length < 8 || !words.every((word) => lower.includes(word))) continue;
        // Keep the line short: centre it on the first match.
        const at = lower.indexOf(words[0]);
        let start = Math.max(0, at - 60);
        // Start at a word boundary, not mid-word.
        if (start > 0) start = line.indexOf(" ", start) + 1 || start;
        const excerpt =
          (start ? "…" : "") +
          line.slice(start, start + 180) +
          (line.length > start + 180 ? "…" : "");
        hits.push({
          slug: chapter.slug,
          title: chapter.title,
          heading,
          anchor,
          parts: excerpt
            .split(pattern)
            .filter(Boolean)
            .map((text) => ({ text, hit: words.includes(text.toLowerCase()) })),
        });
        if (++perChapter >= 2 || hits.length >= limit) break;
      }
      if (perChapter >= 2 || hits.length >= limit) break;
    }
    if (hits.length >= limit) break;
  }
  return hits;
}
