// Public reading tiers: server-side gating of chapters and signed reader sessions.
import assert from "node:assert/strict";
import { registerHooks } from "node:module";

registerHooks({
  resolve(specifier, context, nextResolve) {
    const internal =
      /^\.\/(content|plans|gating|daily)$/.test(specifier) && context.parentURL?.includes("/lib/");
    return nextResolve(internal ? specifier + ".ts" : specifier, context);
  },
});

const { gateArticle, mediaIds } = await import("../lib/gating.ts");
const { buildTest } = await import("../lib/mock-test.ts");
const { dailyQuestion, streak, previousDay, withoutCitations } = await import("../lib/daily.ts");
const { signSession, verifySession, safeReturnPath, usableSecret } =
  await import("../lib/reader-session.ts");

const image = "/api/media?id=0f6b6c1e-7f1d-4f43-9a55-3d6d8c1b2a10";
const hidden = "/api/media?id=aaaaaaaa-7f1d-4f43-9a55-3d6d8c1b2a10";
const question = (n) => ({
  question: "Question number " + n,
  options: ["a", "b", "c", "d"],
  answer: 0,
  explanations: ["right", "wrong", "wrong", "wrong"],
  clue: "clue text",
  trap: "trap text",
  takeaway: "takeaway",
});
const article = {
  title: "Gating sample",
  slug: "gating-sample",
  subject: "Paediatrics",
  system: "Renal",
  topic: "Sample",
  summary: "Sample summary text",
  pearls: [],
  references: [],
  flashcards: [{ front: "front side", back: "back side" }],
  mcqs: [1, 2, 3, 4, 5].map(question),
  body: [
    "Intro paragraph.",
    "",
    "## One",
    `![Figure](${image})`,
    "```case",
    "First case",
    "## not a heading inside a fence",
    "```",
    "## Two",
    "```case",
    "Second case",
    "```",
    "## Three",
    `![Hidden](${hidden})`,
    "## Four",
    "Last section text.",
  ].join("\n"),
};

// 1. Visitors: intro + two sections, no cases, no questions, no flashcards.
const visitor = gateArticle(article, "visitor");
assert.match(visitor.body, /Intro paragraph/);
assert.match(visitor.body, /## One/);
assert.match(visitor.body, /## Two/);
assert.doesNotMatch(visitor.body, /## Three|## Four|Last section|First case|Second case/);
assert.equal(visitor.mcqs.length, 0);
assert.deepEqual(visitor.flashcards, []);
const { preview, ...counts } = visitor.lock;
assert.deepEqual(counts, { tier: "visitor", sections: 2, mcqs: 5, cases: 2, flashcards: 1 });
// The teaser carries titles, a short excerpt and question stems only; never answers or images.
assert.deepEqual(preview.headings, ["Three", "Four"]);
assert.equal(preview.excerpt, "Last section text.");
assert.deepEqual(preview.questions, ["Question number 1", "Question number 2"]);
assert.doesNotMatch(JSON.stringify(preview), /aaaaaaaa|right|explanations/);
assert.deepEqual(mediaIds(visitor.body), ["0f6b6c1e-7f1d-4f43-9a55-3d6d8c1b2a10"]);

// 2. Free: every section, one case, two questions.
const free = gateArticle(article, "free");
assert.match(free.body, /## Four/);
assert.match(free.body, /Last section text/);
assert.match(free.body, /First case/);
assert.match(free.body, /## not a heading inside a fence/);
assert.doesNotMatch(free.body, /Second case/);
assert.equal(free.mcqs.length, 2);
assert.equal(free.lock.mcqs, 3);
assert.equal(free.lock.cases, 1);
assert.equal(free.lock.sections, 0);
assert.ok(mediaIds(free.body).includes("aaaaaaaa-7f1d-4f43-9a55-3d6d8c1b2a10"));

// 3. Premium sees everything; only editors see who reviewed it.
const reviewed = { ...article, reviewer: "editor@example.com", assignedReviewer: "Dr X" };
assert.equal(gateArticle(reviewed, "editor"), reviewed);
assert.equal(gateArticle(reviewed, "premium").reviewer, undefined);
assert.equal(gateArticle(reviewed, "premium").assignedReviewer, "");
assert.equal(gateArticle(reviewed, "premium").body, article.body);
for (const tier of ["visitor", "free"])
  assert.equal(gateArticle(reviewed, tier).reviewer, undefined);
assert.equal(gateArticle(article, "free").title, article.title);

// 3b. Mock tests: visitors get none, free only the questions their plan shows, premium all.
assert.deepEqual(buildTest([article], "visitor", {}), []);
const freeTest = buildTest([article, { ...article, slug: "b" }], "free", {});
assert.equal(freeTest.length, 4);
assert.ok(freeTest.every((q) => /number [12]$/.test(q.question)));
assert.equal(buildTest([article], "premium", { count: 10 }).length, 5);
assert.deepEqual(
  buildTest([article], "premium", { seed: 42 }),
  buildTest([article], "premium", { seed: 42 }),
);
assert.equal(buildTest([article], "premium", { subject: "Medicine" }).length, 0);

// 3c. Custom tests draw only from the chosen questions.
assert.deepEqual(
  buildTest([article], "premium", { only: new Set(["gating-sample#3"]) }).map((q) => q.index),
  [3],
);
assert.equal(buildTest([article], "premium", { skip: new Set(["gating-sample#0"]) }).length, 4);

// 3d. Question of the day: same for everyone on a day; streaks count consecutive days.
assert.deepEqual(dailyQuestion([article], "2026-11-10"), dailyQuestion([article], "2026-11-10"));
assert.equal(dailyQuestion([], "2026-11-10"), undefined);
assert.equal(previousDay("2026-03-01"), "2026-02-28");
const days = (...list) => ({ days: Object.fromEntries(list.map((d) => [d, { correct: true }])) });
assert.equal(streak(days("2026-11-08", "2026-11-09", "2026-11-10"), "2026-11-10"), 3);
assert.equal(streak(days("2026-11-08", "2026-11-09"), "2026-11-10"), 2); // still alive today
assert.equal(streak(days("2026-11-07"), "2026-11-10"), 0);
assert.equal(withoutCitations("Kasai before 60 days [3]."), "Kasai before 60 days.");

// 4. Sessions: signed, expiring, tamper-proof.
const secret = "x".repeat(40);
const id = "0f6b6c1e-7f1d-4f43-9a55-3d6d8c1b2a10";
const token = await signSession(secret, id);
assert.equal(await verifySession(secret, token), id);
assert.equal(await verifySession("y".repeat(40), token), null);
assert.equal(await verifySession(secret, token.replace(/^0/, "1")), null);
assert.equal(await verifySession(secret, token, Date.now() + 31 * 86400000), null);
assert.equal(await verifySession(secret, undefined), null);
assert.equal(await verifySession(secret, "garbage"), null);
assert.equal(usableSecret("short"), null);

// 5. Return paths stay on this site and away from auth routes.
assert.equal(safeReturnPath("/topic/x#practice"), "/topic/x#practice");
assert.equal(safeReturnPath("https://evil.example/"), "/");
assert.equal(safeReturnPath("//evil.example/"), "/");
assert.equal(safeReturnPath("/\\evil.example"), "/");
assert.equal(safeReturnPath("/auth/google"), "/");

console.log("Reader access tests passed.");
