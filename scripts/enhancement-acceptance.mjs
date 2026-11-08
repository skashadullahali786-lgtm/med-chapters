import assert from "node:assert/strict";
import { seed } from "../lib/content.ts";

const base = process.env.MED_TEST_ORIGIN || "http://127.0.0.1:5175";
const login = await fetch(base + "/signin-with-chatgpt?return_to=/", { redirect: "manual" });
const cookie = login.headers.get("set-cookie")?.split(";")[0];
assert.ok(cookie, "Start the local app with mock sign-in");
const headers = { Cookie: cookie, Origin: base, "Content-Type": "application/json" };

async function save(data, status = 200) {
  const response = await fetch(base + "/api/library", {
    method: "POST",
    headers,
    body: JSON.stringify(data),
  });
  const result = await response.json();
  assert.equal(response.status, status, JSON.stringify(result));
  return result;
}

const slug = "enhancement-acceptance-" + Date.now();
const input = { ...seed, slug, title: "Local enhancement acceptance", status: "draft" };
const originalImport = JSON.stringify({ schemaVersion: 1, article: input });
const evidence = [
  {
    claim: "The auricular lobule lacks cartilage.",
    source: "Private test source",
    locator: "Test locator",
    status: "Needs review",
  },
];
const retrieval = [
  {
    source: "Private test file",
    locator: "Section 2",
    status: "Partial",
    gap: "Section 3 unreadable",
  },
];
await save({ ...input, retrieval: [{ ...retrieval[0], gap: "" }] }, 400);
const row = await save({ ...input, originalImport, evidence, retrieval });
const originalRoute = base + "/api/library/original?id=" + row.id;
assert.equal((await fetch(originalRoute)).status, 401);
const original = await (await fetch(originalRoute, { headers })).json();
assert.equal(original.original, originalImport);
assert.deepEqual(original.evidence, evidence);
assert.deepEqual(original.retrieval, retrieval);
const library = await (await fetch(base + "/api/library", { headers })).json();
const listed = library.find((article) => article.id === row.id);
assert.ok(listed);
assert.equal(listed.originalImport, undefined);
assert.equal(listed.evidence, undefined);
assert.equal(listed.retrieval, undefined);
await save({ ...row, originalImport: "Replace original" }, 400);
const review = await save({ ...row, status: "review", evidence, retrieval });
await save({ ...review, status: "published", reviewConfirmed: true, retrieval, evidence }, 400);
const verified = [{ ...evidence[0], status: "Verified" }];
await save(
  {
    ...review,
    body: review.body + "\n\nUnreviewed edit.",
    status: "published",
    reviewConfirmed: true,
    retrieval,
    evidence: verified,
  },
  400,
);
await save(
  {
    ...review,
    status: "published",
    reviewConfirmed: true,
    retrieval,
    evidence: [{ ...verified[0], locator: "Changed" }],
  },
  400,
);
await save(
  { ...review, status: "published", reviewConfirmed: true, retrieval: [], evidence: verified },
  400,
);
await save({
  ...review,
  status: "published",
  reviewConfirmed: true,
  retrieval,
  evidence: verified,
});
assert.equal((await fetch(base + "/topic/" + slug, { headers })).status, 200);
assert.equal((await (await fetch(originalRoute, { headers })).json()).original, originalImport);
const history = await (await fetch(base + "/api/revisions?id=" + row.id, { headers })).json();
assert.ok(history.length >= 3);
for (const revision of history) {
  const snapshot = JSON.parse(revision.data);
  assert.equal(snapshot.originalImport, undefined);
  assert.equal(snapshot.evidence, undefined);
  assert.equal(snapshot.retrieval, undefined);
}

const invalid = await save({
  ...input,
  slug: slug + "-invalid",
  body: input.body + "\n\nMissing citation [99].",
});
const invalidReview = await save({ ...invalid, status: "review" });
assert.match(
  (await save({ ...invalidReview, status: "published", reviewConfirmed: true }, 400)).error,
  /missing reference/,
);
console.log("Original import, private evidence, publication guards and reviewed reader passed.");

const suggestion = {
  id: crypto.randomUUID(),
  location: "Core concept",
  finding: "Clarify the terminology.",
  proposedChange: "Define the term at first use.",
  decision: "Pending",
  note: "",
};
const withSuggestion = await save({
  ...input,
  slug: slug + "-suggestion",
  suggestions: [suggestion],
});
const suggestionDetails = await (
  await fetch(base + "/api/library/original?id=" + withSuggestion.id, { headers })
).json();
assert.deepEqual(suggestionDetails.suggestions, [suggestion]);
const suggestionReview = await save({
  ...withSuggestion,
  status: "review",
  suggestions: [suggestion],
});
const approval = { ...suggestionReview, status: "published", reviewConfirmed: true };
assert.match(
  (await save({ ...approval, suggestions: [suggestion] }, 400)).error,
  /Resolve all review suggestions/,
);
await save({ ...approval, suggestions: [{ ...suggestion, decision: "Rejected" }] }, 400);
await save({ ...approval, suggestions: [] }, 400);
const decision = {
  ...suggestion,
  decision: "Rejected",
  note: "Already defined in the preceding section.",
};
await save({ ...approval, suggestions: [decision] });
const savedDecision = await (
  await fetch(base + "/api/library/original?id=" + withSuggestion.id, { headers })
).json();
assert.deepEqual(savedDecision.suggestions, [decision]);
console.log("Private review suggestions and publication decisions passed.");

const snapshotSlug = slug + "-snapshot";
const snapshotDraft = await save({ ...input, slug: snapshotSlug });
const submittedSnapshot = await save({ ...snapshotDraft, status: "review" });
const approved = await save({ ...submittedSnapshot, status: "published", reviewConfirmed: true });
const working = await save({
  ...approved,
  body: approved.body + "\n\nWorking revision.",
  status: "draft",
});
const readerLibrary = async () =>
  (await (await fetch(urlForPublished(), { headers })).json()).find(
    (article) => article.slug === snapshotSlug,
  );
function urlForPublished() {
  return base + "/api/library?view=published";
}
assert.equal((await readerLibrary()).body, approved.body);
const topicUrl = base + "/topic/" + snapshotSlug;
assert.doesNotMatch(await (await fetch(topicUrl, { headers })).text(), /Working revision\./);
const nextReview = await save({ ...working, status: "review" });
assert.equal((await readerLibrary()).body, approved.body);
const nextApproval = await save({ ...nextReview, status: "published", reviewConfirmed: true });
assert.equal((await readerLibrary()).body, nextApproval.body);
const changeVisibility = (action, version) =>
  fetch(base + "/api/library", {
    method: "PATCH",
    headers,
    body: JSON.stringify({ id: nextApproval.id, action, version }),
  });
assert.equal((await changeVisibility("delete", nextApproval.version)).status, 200);
assert.equal(await readerLibrary(), undefined);
assert.equal((await changeVisibility("restore", nextApproval.version + 1)).status, 200);
assert.equal(await readerLibrary(), undefined);
assert.equal((await fetch(topicUrl, { headers })).status, 404);
console.log(
  "Last approval remains readable until the replacement is approved, and Trash stays private.",
);

const flashcardSlug = slug + "-flashcards";
const flashcards = Array.from({ length: 30 }, (_, index) => ({
  front: "Flashcard prompt " + (index + 1),
  back: "Reviewed answer [1].",
}));
const cardDraft = await save({ ...input, slug: flashcardSlug, flashcards });
const addCards = async () =>
  fetch(base + "/api/study", {
    method: "POST",
    headers,
    body: JSON.stringify({ action: "generate", slug: flashcardSlug }),
  });
assert.equal((await addCards()).status, 400);
const cardReview = await save({ ...cardDraft, status: "review" });
const cardApproval = await save({ ...cardReview, status: "published", reviewConfirmed: true });
await save({
  ...cardApproval,
  status: "draft",
  flashcards: [{ front: "Unapproved card", back: "Draft answer." }],
});
const importedCards = await addCards();
assert.equal(importedCards.status, 200, await importedCards.clone().text());
assert.equal((await importedCards.json()).count, 30);
assert.equal((await (await addCards()).json()).count, 0);
const study = await (await fetch(base + "/api/study", { headers })).json();
const topicDeck = study.cards.filter((card) => card.slug === flashcardSlug);
assert.deepEqual(
  topicDeck.map((card) => card.front).sort(),
  flashcards.map((card) => card.front).sort(),
);
console.log("Only approved flashcards enter Revision. Repeated imports add no duplicates.");
