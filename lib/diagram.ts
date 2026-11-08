import { safeImage } from "./blocks";

/*
 * Labelled diagram: a private (or permitted) image plus numbered hotspots.
 *
 *   ```diagram
 *   image: /api/media?id=<uuid>
 *   caption: Pinna landmarks
 *   credit: Original illustration
 *   42.5, 18 | Helix
 *   ```
 *
 * Point lines are "x, y | label" with x and y as percentages of the image width/height.
 */

export type DiagramPoint = { x: number; y: number; label: string };
export type Diagram = { image: string; caption: string; credit: string; points: DiagramPoint[] };

const clamp = (value: number) => Math.min(100, Math.max(0, Math.round(value * 10) / 10));

export function parseDiagram(text: string): Diagram {
  const diagram: Diagram = { image: "", caption: "", credit: "", points: [] };
  for (const raw of text.split("\n")) {
    const line = raw.trim();
    const field = /^(image|caption|credit):\s*(.*)$/i.exec(line);
    if (field) {
      const key = field[1].toLowerCase() as "image" | "caption" | "credit";
      diagram[key] = field[2].trim();
      continue;
    }
    const point = /^(-?\d+(?:\.\d+)?)\s*,\s*(-?\d+(?:\.\d+)?)\s*\|\s*(.+)$/.exec(line);
    if (point && diagram.points.length < 40)
      diagram.points.push({
        x: clamp(Number(point[1])),
        y: clamp(Number(point[2])),
        label: point[3].trim().slice(0, 120),
      });
  }
  return diagram;
}

export function serializeDiagram(diagram: Diagram): string {
  const clean = (value: string) => value.replace(/\n/g, " ").trim();
  return [
    `image: ${clean(diagram.image)}`,
    diagram.caption && `caption: ${clean(diagram.caption)}`,
    diagram.credit && `credit: ${clean(diagram.credit)}`,
    ...diagram.points.map(
      (point) => `${clamp(point.x)}, ${clamp(point.y)} | ${clean(point.label) || "Label"}`,
    ),
  ]
    .filter(Boolean)
    .join("\n");
}

export const diagramImage = (diagram: Diagram) =>
  safeImage(diagram.image) ? diagram.image : undefined;
