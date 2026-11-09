// Evidence gate: section-level verification, stray dose lines and suggested checklist rows.
import assert from "node:assert/strict";
import { registerHooks } from "node:module";

registerHooks({
  resolve(specifier, context, nextResolve) {
    const internal =
      /^\.\/(blocks|content|diagram|article-evidence|topic-blueprints|clinical-case|brand)$/.test(
        specifier,
      ) && context.parentURL?.includes("/lib/");
    return nextResolve(internal ? specifier + ".ts" : specifier, context);
  },
});

const { clinicalEvidenceIssues, suggestedEvidenceRows, sectionClaim } =
  await import("../lib/article-import.ts");

const article = {
  title: "Evidence sample",
  slug: "evidence-sample",
  subject: "Paediatrics",
  system: "Neonatology",
  topic: "Sample",
  summary: "A sample summary for tests",
  pearls: [],
  references: [{ title: "IAP guideline", url: "https://example.org/iap" }],
  mcqs: [],
  body: [
    "## Overview",
    "Jaundice is common.",
    "Give vitamin K 1 mg IM at birth. [1]",
    "## Management",
    "- Start phototherapy above the threshold. [1]",
    "- Exchange transfusion if bilirubin keeps rising. [1]",
  ].join("\n"),
};

const verified = (claim) => ({
  claim,
  source: "IAP guideline",
  locator: "Section 4",
  status: "Verified",
});

// 1. Nothing verified: one issue per section, plus the dose line in Overview's section.
let issues = clinicalEvidenceIssues(article, []);
assert.equal(issues.length, 2);
assert.match(issues.join("\n"), /section "Management" \(2 clinical lines\)/);
assert.match(issues.join("\n"), /section "Overview" \(1 clinical line\)/);
assert.deepEqual(suggestedEvidenceRows(article, []), [
  sectionClaim("Overview"),
  sectionClaim("Management"),
]);

// 2. Verifying the Management section clears both management lines but not the dose.
issues = clinicalEvidenceIssues(article, [verified("Section: Management")]);
assert.equal(issues.length, 1);
assert.match(issues[0], /Overview/);

// 3. A single verified line also works; unverified or source-less entries do not count.
assert.deepEqual(
  clinicalEvidenceIssues(article, [
    verified("Section: Management"),
    verified("Give vitamin K 1 mg IM at birth."),
  ]),
  [],
);
assert.equal(
  clinicalEvidenceIssues(article, [{ ...verified("Section: Management"), status: "Needs review" }])
    .length,
  2,
);
assert.equal(
  clinicalEvidenceIssues(article, [{ ...verified("Section: Management"), locator: "" }]).length,
  2,
);

// 4. Rows already listed are not suggested again.
assert.deepEqual(
  suggestedEvidenceRows(article, [
    { claim: "Section: Overview", source: "", locator: "", status: "Needs review" },
  ]),
  [sectionClaim("Management")],
);

// 5. Lines outside any section are still checked one by one.
const loose = {
  ...article,
  body: "Give paracetamol 15 mg/kg per dose. [1]\n\n## Notes\nPlain text.",
};
assert.deepEqual(suggestedEvidenceRows(loose, []), ["Give paracetamol 15 mg/kg per dose. [1]"]);

console.log("Evidence gate tests passed.");
