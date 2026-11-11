// Growth features: grand-test weeks, the same questions for everyone, public names, discounts.
import assert from "node:assert/strict";
import { registerHooks } from "node:module";

registerHooks({
  resolve(specifier, context, nextResolve) {
    const internal =
      /^\.\/(gating|plans|blocks|content)$/.test(specifier) && context.parentURL?.includes("/lib/");
    return nextResolve(internal ? specifier + ".ts" : specifier, context);
  },
});

const { grandWeek, weekSeed, grandTest, buildTest, publicName, testSizes } =
  await import("../lib/mock-test.ts");
const { discounted, normalCode, referralPercent } = await import("../lib/discount.ts");

// ISO weeks in India time: Monday 00:30 IST is already the new week.
assert.equal(grandWeek(new Date("2026-11-11T06:00:00Z")), "2026-W46");
assert.equal(grandWeek(new Date("2026-11-15T18:00:00Z")), "2026-W46"); // Sun 23:30 IST
assert.equal(grandWeek(new Date("2026-11-15T19:00:00Z")), "2026-W47"); // Mon 00:30 IST
assert.equal(grandWeek(new Date("2027-01-01T06:00:00Z")), "2026-W53");
assert.equal(weekSeed("2026-W46"), weekSeed("2026-W46"));
assert.notEqual(weekSeed("2026-W46"), weekSeed("2026-W47"));

const mcq = (n) => ({
  question: "Question " + n,
  options: ["A", "B", "C", "D"],
  answer: 0,
  explanations: ["a", "b", "c", "d"],
  clue: "",
  trap: "",
  takeaway: "",
});
const library = Array.from({ length: 8 }, (_, chapter) => ({
  slug: "chapter-" + chapter,
  title: "Chapter " + chapter,
  subject: chapter % 2 ? "Anatomy" : "Physiology",
  body: "## 1. A\n- x",
  mcqs: Array.from({ length: 10 }, (_, n) => mcq(chapter * 10 + n)),
  pearls: [],
  references: [],
}));
const first = grandTest(library, "2026-W46");
assert.equal(first.length, 50);
assert.deepEqual(
  grandTest(library, "2026-W46").map((q) => q.slug + q.index),
  first.map((q) => q.slug + q.index),
  "everyone gets the same grand test in a week",
);
assert.notDeepEqual(
  grandTest(library, "2026-W47").map((q) => q.slug + q.index),
  first.map((q) => q.slug + q.index),
);
assert.ok(first.every((q) => q.subject === "Anatomy" || q.subject === "Physiology"));

// Custom builder: several subjects, or one chapter.
assert.ok(testSizes.includes(100));
const anatomy = buildTest(library, "premium", { subjects: ["Anatomy"], count: 20, seed: 3 });
assert.equal(anatomy.length, 20);
assert.ok(anatomy.every((q) => q.subject === "Anatomy"));
const oneChapter = buildTest(library, "premium", { chapter: "chapter-2", count: 50, seed: 3 });
assert.equal(oneChapter.length, 10);
assert.ok(oneChapter.every((q) => q.slug === "chapter-2"));

assert.equal(publicName("Dr. Sekh Ashadulla Ali"), "Sekh A.");
assert.equal(publicName("Priya"), "Priya");
assert.equal(publicName("  "), "A reader");

assert.equal(discounted(299, 20), 23920);
assert.equal(discounted(49, referralPercent), 4410);
assert.equal(discounted(1, 90), 100, "never below ₹1");
assert.equal(normalCode(" jr-2026 !"), "JR-2026");

console.log("Growth features: grand-test weeks, custom tests, public names and discounts passed.");
