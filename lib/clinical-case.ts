/*
 * Clinical case block:
 *
 *   ```case
 *   A 4-year-old presents with … (scenario; may span lines)
 *
 *   ? What is the most likely diagnosis?
 *   = Answer with reasoning [1]. See [[nephrotic-syndrome]].
 *
 *   ? What is the next investigation?
 *   = …
 *   ```
 *
 * The scenario is everything before the first "? " line. Each "? " starts a step; the
 * following "= " line (and any continuation lines) is its revealed answer.
 */

export type CaseStep = { question: string; answer: string };
export type ClinicalCase = { scenario: string; steps: CaseStep[] };

export function parseCase(text: string): ClinicalCase {
  const scenario: string[] = [];
  const steps: CaseStep[] = [];
  let current: CaseStep | null = null;
  let inAnswer = false;
  for (const raw of text.split("\n")) {
    const line = raw.trimEnd();
    const question = /^\?\s+(.+)$/.exec(line.trim());
    const answer = /^=\s?(.*)$/.exec(line.trim());
    if (question) {
      current = { question: question[1].trim(), answer: "" };
      steps.push(current);
      inAnswer = false;
    } else if (answer && current) {
      current.answer = [current.answer, answer[1]].filter(Boolean).join("\n");
      inAnswer = true;
    } else if (current) {
      if (!line.trim()) continue;
      if (inAnswer) current.answer += "\n" + line.trim();
      else current.question += " " + line.trim();
    } else scenario.push(line);
  }
  return { scenario: scenario.join("\n").trim(), steps };
}
