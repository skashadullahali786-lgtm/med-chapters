import { z } from "zod";
import { getDb } from "@/db";
import { grandResults } from "@/db/schema";
import { getViewer } from "@/app/viewer";
import { publishedLibrary } from "@/lib/server-article";
import { hasPremium } from "@/lib/plans";
import { grandTest, grandWeek } from "@/lib/mock-test";
import { recordAnswer } from "@/lib/reader-records";
import { publicName, rankOf } from "@/lib/grand-test";

const input = z.object({
  week: z.string().regex(/^\d{4}-W\d{2}$/),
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

/** Scores this week's grand test on the server, once per reader, and returns their rank. */
export async function POST(req: Request) {
  if (req.headers.get("origin") !== new URL(req.url).origin)
    return new Response("Forbidden", { status: 403 });
  const viewer = await getViewer();
  if (viewer.kind !== "reader" || !viewer.id)
    return Response.json({ error: "Sign in required" }, { status: 401 });
  if (!hasPremium(viewer.tier))
    return Response.json({ error: "The grand test is part of Premium." }, { status: 403 });
  const parsed = input.safeParse(await req.json().catch(() => null));
  if (!parsed.success) return Response.json({ error: "Invalid answers" }, { status: 400 });
  const test = parsed.data;
  if (test.week !== grandWeek())
    return Response.json({ error: "This week's grand test has closed." }, { status: 400 });
  const questions = grandTest(await publishedLibrary(), test.week);
  if (
    test.answers.length !== questions.length ||
    test.answers.some(
      (answer, i) => answer.slug !== questions[i].slug || answer.index !== questions[i].index,
    )
  )
    return Response.json({ error: "These are not this week's questions." }, { status: 400 });
  const readerId = viewer.id.replace(/^reader:/, "");
  let correct = 0;
  let wrong = 0;
  for (const [i, answer] of test.answers.entries()) {
    if (answer.selected === null) continue;
    if (answer.selected === questions[i].answer) correct++;
    else wrong++;
  }
  // One attempt per week: the id is week + reader, so a second submit is refused.
  const inserted = await getDb()
    .insert(grandResults)
    .values({
      id: test.week + ":" + readerId,
      week: test.week,
      readerId,
      name: publicName(viewer.name ?? ""),
      correct,
      wrong,
      marks: correct * 4 - wrong,
      total: questions.length,
      seconds: test.seconds,
      createdAt: new Date().toISOString(),
    })
    .onConflictDoNothing()
    .returning({ id: grandResults.id });
  if (!inserted.length)
    return Response.json(
      { error: "You have already taken this week's grand test." },
      { status: 409 },
    );
  // Wrong answers still go to Revision → Missed, like any test.
  for (const [i, answer] of test.answers.entries())
    if (answer.selected !== null)
      await recordAnswer(viewer.id, answer.slug, answer.index, questions[i], answer.selected);
  return Response.json(await rankOf(test.week, readerId));
}
