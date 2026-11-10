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
