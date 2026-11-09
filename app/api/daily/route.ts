import { z } from "zod";
import { getViewer } from "@/app/viewer";
import { publishedLibrary } from "@/lib/server-article";
import { dailyQuestion, istDay, streak, type DailyRecord } from "@/lib/daily";
import { readRecord, recordAnswer, writeRecord } from "@/lib/reader-records";

const input = z.object({ selected: z.number().int().min(0).max(3) });

/** Answer today's question. The first answer of the day counts toward the streak. */
export async function POST(req: Request) {
  const viewer = await getViewer();
  if (!viewer.id) return Response.json({ error: "Sign in to keep a streak" }, { status: 401 });
  if (req.headers.get("origin") !== new URL(req.url).origin)
    return new Response("Forbidden", { status: 403 });
  try {
    const { selected } = input.parse(await req.json());
    const today = istDay();
    const library = await publishedLibrary();
    const daily = dailyQuestion(library, today);
    if (!daily) throw Error("No question today");
    const record: DailyRecord & { answers?: Record<string, number> } = (await readRecord<
      DailyRecord & { answers?: Record<string, number> }
    >(viewer.id, "~daily")) ?? { days: {} };
    if (!record.days[today]) {
      record.days[today] = { correct: selected === daily.answer };
      record.answers = { [today]: selected };
      // Keep the record small: the last 400 days are enough for any streak.
      const days = Object.keys(record.days).sort();
      for (const day of days.slice(0, Math.max(0, days.length - 400))) delete record.days[day];
      record.best = Math.max(record.best ?? 0, streak(record, today));
      await writeRecord(viewer.id, "~daily", record);
      const article = library.find((item) => item.slug === daily.slug);
      const question = article?.mcqs[daily.index];
      if (question) await recordAnswer(viewer.id, daily.slug, daily.index, question, selected);
    }
    const chosen = record.answers?.[today] ?? selected;
    return Response.json({
      selected: chosen,
      correct: chosen === daily.answer,
      answer: daily.answer,
      streak: streak(record, today),
      best: record.best ?? 0,
    });
  } catch (error) {
    return Response.json(
      { error: error instanceof Error ? error.message : "Could not save" },
      { status: 400 },
    );
  }
}
