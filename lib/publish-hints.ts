/** A short "how to fix" for each publishing blocker, so the editor never has to guess. */
export function fixHint(issue: string): string {
  const missing = /refers to missing reference \[(\d+)\]/.exec(issue);
  if (missing)
    return `Add reference ${missing[1]} under References, or delete the [${missing[1]}] mark from the text.`;
  if (/placeholder metadata/.test(issue))
    return "Open References and replace that entry's title and link with the real source (journal, guideline or book page).";
  if (/repeats an earlier source URL/.test(issue))
    return "Delete the duplicate under References and point its citations to the first copy.";
  if (/repeats an earlier question/.test(issue))
    return "Edit or delete the duplicate under Questions.";
  if (/duplicate options/.test(issue)) return "Make all four answer options different.";
  if (/repeats an earlier prompt/.test(issue))
    return "Edit or delete the duplicate under Flashcards.";
  if (/needs a citation/.test(issue))
    return "Replace [citation needed] with a reference number like [1].";
  if (/comparison table/.test(issue))
    return "Open the table in the editor: give it a header row and the same number of cells in every row.";
  if (/placeholders/.test(issue))
    return "Search the chapter for [citation needed], [verify], TODO or TBD and replace each with a reference, or remove the sentence.";
  if (/Priority clinical claim/.test(issue))
    return "Use “Go to Claim evidence”, then Verify that section's row.";
  return "";
}
