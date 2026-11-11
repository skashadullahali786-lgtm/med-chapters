/** A second, independent pass: paste after the draft, in a new chat with the same sources. */
export function checkPrompt(title: string) {
  return [
    `You are checking a medical study chapter${title ? ` titled "${title}"` : ""} that another writer drafted. Do not rewrite it. Find errors.`,
    "I will paste the chapter (and attach the sources). Work only from sources you can actually open; say so when you cannot.",
    "1. Numbers: list every dose, cut-off value, age, duration, percentage and unit in the chapter. For each, quote the supporting line from the source with its page or section, or mark it UNSUPPORTED or CONTRADICTED.",
    "2. Recommendations: for each diagnostic criterion and management step, check it against current Indian guidance where it exists (IAP, NNF, national programmes), then international guidance. Flag anything outdated, with the year of the guidance.",
    "3. Questions: for each MCQ, confirm from the chapter text that the keyed answer is the single best answer, that no other option is also correct, and that each explanation matches the chapter. Flag ambiguous stems.",
    "4. Flashcards, rapid recall and every algorithm branch: confirm each agrees with the chapter body.",
    "5. Safety: flag any missing qualifier (age group, contraindication, laterality, renal or hepatic adjustment) that could mislead a reader.",
    "Return a table: Location | Text as written | Problem | Source and locator | Suggested correction. Then list anything you could not check. Do not approve the chapter; a doctor makes the final decision.",
  ].join("\n");
}

/** Asks the AI to fix only the listed problems and return the corrected chapter. */
export function repairPrompt(title: string, problems: string[]) {
  return [
    `The chapter${title ? ` "${title}"` : ""} you wrote did not pass the import or publishing checks. Fix only the problems below and change nothing else: keep every other fact, citation, heading and question exactly as it is.`,
    "Problems:",
    ...problems.map((problem, index) => `${index + 1}. ${problem}`),
    "Rules: do not invent facts, citations or page numbers to satisfy a check. If a problem can only be fixed with a source you cannot open, leave that item unchanged and tell me which one.",
    "Return the complete corrected chapter in the same format as before (the same JSON structure, including the evidence array), followed by a short list of what you changed.",
  ].join("\n");
}

/** Asks for extra MCQs for a chapter, in the exact import shape, without repeating existing ones. */
export function moreQuestionsPrompt(
  chapter: { title: string; subject: string; body: string; references: { title: string }[] },
  existing: string[],
  count: number,
) {
  return [
    `Write ${count} new NEET-PG / INI-CET style single-best-answer questions for the ${chapter.subject} chapter "${chapter.title}".`,
    "Use only facts stated in the chapter text below and in its references. Do not invent facts, doses, cut-offs or PYQ years.",
    "Mix them: about one third recall, one third clinical application (a short patient vignette) and one third two-step reasoning. Make every distractor plausible and from the same category as the answer, with exactly one best answer.",
    "Do not repeat or lightly reword any of these existing questions:",
    ...existing.map((question, index) => `${index + 1}. ${question.slice(0, 200)}`),
    "Return ONLY a JSON array, no other text, where each item is:",
    JSON.stringify(
      {
        case: "optional short shared vignette, or omit",
        question: "the stem",
        options: ["A", "B", "C", "D"],
        answer: 0,
        explanations: [
          "why A is right or wrong",
          "why B is right or wrong",
          "why C is right or wrong",
          "why D is right or wrong",
        ],
        clue: "the key word in the stem that points to the answer",
        trap: "the most tempting wrong option and why it is wrong",
        takeaway: "one-line fact to remember",
      },
      null,
      1,
    ),
    "\"answer\" is the index (0–3) of the correct option. Cite the correct option's explanation with the chapter's reference numbers [n] where the chapter does. A doctor checks every question before it is published.",
    "",
    `References: ${chapter.references.map((reference, index) => `[${index + 1}] ${reference.title}`).join("; ") || "none listed"}`,
    "",
    "Chapter text:",
    chapter.body.slice(0, 30000),
  ].join("\n");
}
