import assert from "node:assert/strict";
import { seed } from "../lib/content.ts";
import { schedule } from "../lib/learning.ts";
import { parseBlocks, serializeBlocks, safeImage, safeLink } from "../lib/blocks.ts";
import { searchScore, relatedTopics } from "../lib/search.ts";

const fixed = new Date("2026-01-01T12:00:00.000Z");
assert.equal(schedule("again", 7, fixed).dueAt, "2026-01-01T12:10:00.000Z");
assert.equal(schedule("good", 1, fixed).intervalDays, 3);
assert.equal(schedule("easy", 365, fixed).intervalDays, 365);
assert(searchScore(seed, "ear infection") > 0);
assert.equal(searchScore(seed, "unrelated test topic"), 0);
assert.equal(
  relatedTopics(seed, [seed, { ...seed, slug: "auricular-anatomy", subject: "Anatomy" }])[0].slug,
  "auricular-anatomy",
);
const body =
  "## Section\n\n**Important** [1]\n\n- First\n- Second\n\n| Name | Value |\n| --- | --- |\n| A | B |\n\n```flow\nStep one\nStep two\n```";
const blocks = parseBlocks(body);
assert.deepEqual(
  blocks.map((b) => b.kind),
  ["heading", "paragraph", "list", "table", "flow"],
);
assert.deepEqual(
  parseBlocks(serializeBlocks(blocks)).map(({ kind, text }) => ({ kind, text })),
  blocks.map(({ kind, text }) => ({ kind, text })),
);
assert.equal(safeImage("/api/sources?id=private"), false);
assert.equal(safeLink("javascript:alert(1)"), false);

const base = "http://127.0.0.1:5173";
const login = await fetch(base + "/signin-with-chatgpt?return_to=/", { redirect: "manual" });
const cookie = login.headers.get("set-cookie").split(";")[0];
const headers = { Cookie: cookie, Origin: base, "Content-Type": "application/json" };
const get = async (path) => {
  const response = await fetch(base + path, { headers });
  assert.equal(response.status, 200, await response.clone().text());
  return response.json();
};
const post = async (path, data, want = 200) => {
  const response = await fetch(base + path, {
    method: "POST",
    headers,
    body: JSON.stringify(data),
  });
  const text = await response.text();
  assert.equal(response.status, want, text);
  return text.startsWith("{") ? JSON.parse(text) : text;
};
assert.equal((await fetch(base + "/api/study")).status, 401);
assert.equal((await fetch(base + "/api/corrections")).status, 401);
assert.equal((await fetch(base + "/api/media?id=unknown")).status, 401);
const slug = "learning-acceptance-" + Date.now();
const draft = await post("/api/library", {
  ...seed,
  slug,
  title: "Learning acceptance fixture",
  status: "draft",
  assignedReviewer: "Local reviewer",
  body,
});
const review = await post("/api/library", { ...draft, status: "review" });
assert.equal(review.assignedReviewer, "Local reviewer");
await post(
  "/api/library",
  {
    ...review,
    body: review.body + " [citation needed]",
    status: "published",
    reviewConfirmed: true,
  },
  400,
);
const article = await post("/api/library", {
  ...review,
  status: "published",
  reviewConfirmed: true,
});
assert(article.reviewedAt);
assert(article.reviewer);
assert(article.reviewDueAt);
const html = await (await fetch(base + "/topic/" + slug, { headers })).text();
assert(html.includes("<table"));
assert(html.includes('class="flowchart"'));
assert(html.includes("#reference-1"));

const answers = seed.mcqs.map((question, index) => ({
  index,
  selected: index === 1 ? (question.answer + 1) % 4 : question.answer,
}));
const attempt = await post("/api/study", { action: "attempt", slug, answers });
assert.equal(attempt.progress.score, 67);
assert(attempt.progress.dueAt);
const wrong = (await get("/api/study")).mistakes.filter((item) => item.slug === slug);
assert.equal(wrong.length, 1);
assert.equal(wrong[0].questionIndex, 1);
const failed = await post("/api/study", {
  action: "mistake",
  id: wrong[0].id,
  selected: answers[1].selected,
});
assert.equal(failed.correct, false);
const corrected = await post("/api/study", {
  action: "mistake",
  id: wrong[0].id,
  selected: seed.mcqs[1].answer,
});
assert.equal(corrected.correct, true);
let study = await get("/api/study");
assert(!study.mistakes.some((item) => item.slug === slug));
assert.equal(study.attempts.filter((item) => item.slug === slug).length, 5);
const due = await post("/api/progress", {
  slug,
  rating: "good",
  completed: true,
  bookmarked: true,
});
assert(due.dueAt > new Date().toISOString());
assert.equal(due.score, 67);
assert(due.bookmarked);
await post("/api/study", { action: "generate", slug: "external-ear" }, 400);
assert.equal((await post("/api/study", { action: "generate", slug })).count, seed.pearls.length);
assert.equal((await post("/api/study", { action: "generate", slug })).count, 0);
const generated = (await get("/api/study")).cards.find((item) => item.slug === slug);
assert(generated);
await post("/api/study", { action: "rate", id: generated.id, rating: "good" });
assert(
  (await get("/api/study")).cards.find((item) => item.id === generated.id).dueAt >
    new Date().toISOString(),
);
const manual = await post("/api/study", {
  action: "card",
  slug,
  front: "Test front",
  back: "Test back",
});
await post("/api/study", {
  action: "card",
  id: manual.id,
  slug,
  front: "Revised front",
  back: "Test back",
});
assert.equal(
  (await get("/api/study")).cards.find((item) => item.id === manual.id).front,
  "Revised front",
);
await post("/api/study", { action: "archive", id: manual.id });
assert(!(await get("/api/study")).cards.some((item) => item.id === manual.id));
await post("/api/corrections", {
  action: "report",
  slug,
  message: "Fixture correction for the local acceptance test.",
});
const correction = (await get("/api/corrections")).find((item) => item.slug === slug);
assert.equal(correction.status, "open");
await post("/api/corrections", {
  action: "resolve",
  id: correction.id,
  resolution: "Confirmed workflow for the fixture.",
});
assert.equal(
  (await get("/api/corrections")).find((item) => item.id === correction.id).status,
  "resolved",
);
const png = Buffer.from(
  "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+a7R0AAAAASUVORK5CYII=",
  "base64",
);
async function imageUpload(original, bytes = png) {
  const data = new FormData();
  data.set("file", new File([bytes], "fixture.png", { type: "image/png" }));
  data.set("original", String(original));
  return fetch(base + "/api/media", {
    method: "POST",
    headers: { Cookie: cookie, Origin: base },
    body: data,
  });
}
assert.equal((await imageUpload(false)).status, 400);
assert.equal((await imageUpload(true, Buffer.from("<script>invalid</script>"))).status, 400);
const uploaded = await imageUpload(true);
assert.equal(uploaded.status, 200);
const file = await uploaded.json();
const image = await fetch(base + file.url, { headers });
assert.equal(image.status, 200);
assert.equal(image.headers.get("x-content-type-options"), "nosniff");
assert.deepEqual(Buffer.from(await image.arrayBuffer()), png);
await post("/api/library", { ...article, status: "draft" });
console.log(
  "Learning acceptance passed: scheduler, search, rich blocks, review metadata, attempts, missed-question retry, flashcards, correction resolution, and protected illustrations.",
);
