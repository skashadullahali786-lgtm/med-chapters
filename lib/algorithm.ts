/*
 * Clickable algorithm block. Indentation (two spaces per level) gives the structure:
 *
 *   ```algorithm
 *   ? Jaundice in the first 24 hours of life
 *     Yes
 *       = Pathological until proven otherwise: urgent TSB, blood group and DCT [1]
 *     No
 *       ? Conjugated bilirubin raised
 *         Yes
 *           = Evaluate for cholestasis
 *         No
 *           = Plot TSB on the hour-specific chart
 *   ```
 *
 * "? " is a decision, the lines one level below it are the choices, and under each choice
 * is either the next "? " decision or an "= " outcome (several "= " lines join into one).
 */

export type AlgorithmNode =
  | { kind: "question"; text: string; options: { label: string; next?: AlgorithmNode }[] }
  | { kind: "result"; text: string };

type Line = { depth: number; text: string };

export function parseAlgorithm(text: string): AlgorithmNode | undefined {
  const lines: Line[] = text
    .split("\n")
    .filter((line) => line.trim())
    .map((line) => ({
      depth: Math.floor((/^\s*/.exec(line)?.[0].replace(/\t/g, "  ").length ?? 0) / 2),
      text: line.trim().replace(/^[-*+]\s+/, ""),
    }));
  let index = 0;

  function node(depth: number): AlgorithmNode | undefined {
    const line = lines[index];
    if (!line || line.depth < depth) return undefined;
    if (line.text.startsWith("=")) {
      const parts: string[] = [];
      while (lines[index] && lines[index].depth >= depth && lines[index].text.startsWith("=")) {
        parts.push(lines[index].text.replace(/^=\s*/, ""));
        index++;
      }
      return { kind: "result", text: parts.join("\n") };
    }
    if (!line.text.startsWith("?")) return undefined;
    const question: AlgorithmNode = {
      kind: "question",
      text: line.text.replace(/^\?\s*/, ""),
      options: [],
    };
    const own = line.depth;
    index++;
    while (lines[index] && lines[index].depth > own) {
      const option = lines[index];
      if (/^[?=]/.test(option.text)) {
        // A decision or outcome without a choice above it: skip so parsing cannot stall.
        index++;
        continue;
      }
      index++;
      question.options.push({ label: option.text, next: node(option.depth + 1) });
      // Anything deeper that was not consumed belongs to nothing; move past it.
      while (lines[index] && lines[index].depth > option.depth) index++;
    }
    return question;
  }
  return node(0);
}

/** Problems an editor should fix before publishing; empty when the algorithm is complete. */
export function algorithmIssues(text: string): string[] {
  const root = parseAlgorithm(text);
  if (!root || root.kind !== "question") return ['Start the algorithm with a "? " decision line.'];
  const issues: string[] = [];
  let outcomes = 0;
  (function walk(node: AlgorithmNode) {
    if (node.kind === "result") {
      outcomes++;
      return;
    }
    if (node.options.length < 2) issues.push(`"${node.text}" needs at least two choices.`);
    for (const option of node.options) {
      if (!option.next) issues.push(`Choice "${option.label}" under "${node.text}" leads nowhere.`);
      else walk(option.next);
    }
  })(root);
  if (outcomes < 2) issues.push("An algorithm needs at least two outcomes.");
  return issues;
}
