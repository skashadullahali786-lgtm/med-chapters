import { z } from "zod";
import { getViewer } from "@/app/viewer";
import { publishedLibrary } from "@/lib/server-article";
import { gateArticle } from "@/lib/gating";
import { hasPremium } from "@/lib/plans";
import { testModes, type TestMode } from "@/lib/mock-test";
import { percentile, testHistory, type TestResult } from "@/lib/test-history";
import { recordAnswer, writeRecord } from "@/lib/reader-records";

const input = z.object({
  mode: z.enum(Object.keys(testModes) as [TestMode, ...TestMode[]]),
  subject: z.string().max(100).default(""),
  seconds: z
    .number()
    .int()
    .min(0)
    .max(4 * 3600),
  answers: z
    .array(
      z.object({
        slug: z.string().max(120),
        index: z.number().int().min(0).max(199),
        selected: z.number().int().min(0).max(3).nullable(),
      }),
    )
    .min(1)
    .max(100),
});

/** Scores a finished test on the server, saves it, and sends wrong answers to Revision. */
export async function POST(req: Request) {
  const viewer = await getViewer();
  if (!viewer.id) return Response.json({ error: "Sign in required" }, { status: 401 });
  if (req.headers.get("origin") !== new URL(req.url).origin)
    return new Response("Forbidden", { status: 403 });
  try {
    const test = input.parse(await req.json());
    const library = await publishedLibrary();
    const premium = hasPremium(viewer.tier);
    let correct = 0;
    let wrong = 0;
    for (const answer of test.answers) {
      const article = library.find((item) => item.slug === answer.slug);
      // Only questions this reader's plan shows can be scored.
      const visible = article && (premium ? article : gateArticle(article, viewer.tier));
      const question = visible?.mcqs[answer.index];
      if (!question) throw Error("Question not found");
      if (answer.selected === null) continue;
      if (await recordAnswer(viewer.id, answer.slug, answer.index, question, answer.selected))
        correct++;
      else wrong++;
    }
    const total = test.answers.length;
    const result: TestResult = {
      at: new Date().toISOString(),
      mode: test.mode,
      subject: test.subject,
      total,
      correct,
      wrong,
      marks: correct * 4 - wrong,
      percent: Math.round((correct / total) * 100),
      seconds: test.seconds,
    };
    const results = [result, ...(await testHistory(viewer.id))].slice(0, 50);
    await writeRecord(viewer.id, "~tests", { results });
    return Response.json({
      result,
      percentile: total >= 10 ? await percentile(result.percent) : undefined,
      best: Math.max(...results.map((item) => item.percent)),
      taken: results.length,
    });
  } catch (error) {
    return Response.json(
      { error: error instanceof Error ? error.message : "Could not save the test" },
      { status: 400 },
    );
  }
}
