// Evidence gate: section-level verification, stray dose lines and suggested checklist rows.
import assert from "node:assert/strict";
import { registerHooks } from "node:module";

registerHooks({
  resolve(specifier, context, nextResolve) {
    const internal =
      /^\.\/(blocks|content|diagram|article-evidence|topic-blueprints|clinical-case|algorithm|brand)$/.test(
        specifier,
      ) && context.parentURL?.includes("/lib/");
    return nextResolve(internal ? specifier + ".ts" : specifier, context);
  },
});

const { clinicalEvidenceIssues, suggestedEvidenceRows, sectionClaim, citedEvidence, tidyEvidence } =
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

// 6. Questions, flashcards and pearls are grouped into one row each, not one per line.
const withPractice = {
  ...article,
  pearls: ["Vitamin K 1 mg IM prevents bleeding."],
  flashcards: [{ front: "Dose of IVIG?", back: "0.5–1 g/kg over 2 hours." }],
  mcqs: [
    {
      question: "A baby has bilirubin 12 mg/dL at 4 weeks. Next step?",
      options: ["a", "b", "c", "d"],
      answer: 0,
      explanations: ["12 mg/dL needs no phototherapy.", "x", "y", "z"],
      clue: "clue",
      trap: "trap",
      takeaway: "take",
    },
  ],
};
const rows = suggestedEvidenceRows(withPractice, [
  verified("Section: Overview"),
  verified("Section: Management"),
]);
assert.deepEqual(
  rows.sort(),
  [
    sectionClaim("Flashcards"),
    sectionClaim("Practice questions"),
    sectionClaim("Rapid recall"),
  ].sort(),
);
assert.deepEqual(
  clinicalEvidenceIssues(withPractice, [
    verified("Section: Overview"),
    verified("Section: Management"),
    verified("Section: Flashcards"),
    verified("Section: Practice questions"),
    verified("Section: Rapid recall"),
  ]),
  [],
);

// 7. Sub-headings are grouped under their main section.
const nested = {
  ...article,
  body: [
    "## 2. Management",
    "### Phototherapy",
    "- Start above threshold. [1]",
    "### Exchange transfusion",
    "- Give 160 mL/kg double volume. [1]",
    "## 3. Exam focus",
    "Plain text.",
  ].join("\n"),
};
assert.deepEqual(suggestedEvidenceRows(nested, []), [sectionClaim("2. Management")]);
assert.deepEqual(clinicalEvidenceIssues(nested, [verified("Section: 2. Management")]), []);

// 8. Rows are pre-filled from the references the covered lines cite.
const cited = {
  ...article,
  references: [
    { title: "AAP 2022 guideline", url: "https://example.org/a", chapter: "Figure 2" },
    { title: "NICE CG98", url: "https://example.org/b", edition: "2023 update" },
    { title: "Unused", url: "https://example.org/c" },
  ],
  body: "## 2. Management\n- Start phototherapy above threshold. [1]\n- Exchange if rising. [1][2]\n## 3. Other\nText. [3]",
};
assert.deepEqual(citedEvidence(cited, "Section: 2. Management"), {
  source: "AAP 2022 guideline; NICE CG98 (2023 update)",
  locator: "[1] Figure 2; [2]",
  cited: [1, 2],
});
assert.deepEqual(citedEvidence(cited, "Section: Missing").source, "");
assert.equal(citedEvidence(cited, "Give 10 mg/kg. [2]").source, "NICE CG98 (2023 update)");

// 9. Tidy: drop duplicates (keeping the verified copy) and unverified rows nothing needs.
const pending = (claim) => ({ claim, source: "", locator: "", status: "Needs review" });
const tidy = tidyEvidence(article, [
  pending("Section: Management"),
  verified("Section: Management"),
  pending("Section: No longer exists"),
  verified("Section: Old but verified"),
  pending("Section: Overview"),
]);
assert.deepEqual(
  tidy.map((entry) => [entry.claim, entry.status]),
  [
    ["Section: Management", "Verified"],
    ["Section: Old but verified", "Verified"],
    ["Section: Overview", "Needs review"],
  ],
);

console.log("Evidence gate tests passed.");
