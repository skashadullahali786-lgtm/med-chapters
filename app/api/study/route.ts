import { and, eq, desc } from "drizzle-orm";
import { z } from "zod";
import { getDb } from "@/db";
import { attempts, mistakes, cards, progress } from "@/db/schema";
import { getViewer } from "@/app/viewer";
import { gateArticle } from "@/lib/gating";
import { publishedArticle } from "@/lib/server-article";
import { schedule } from "@/lib/learning";
import type { Article } from "@/lib/content";
const rating = z.enum(["again", "hard", "good", "easy"]);
const schema = z.discriminatedUnion("action", [
  z.object({
    action: z.literal("attempt"),
    slug: z.string().max(120),
    answers: z
      .array(
        z.object({
          index: z.number().int().min(0).max(29),
          selected: z.number().int().min(0).max(3),
        }),
      )
      .min(1)
      .max(30),
    attempted: z.array(z.number().int().min(0).max(29)).max(30).optional(),
  }),
  z.object({
    action: z.literal("mistake"),
    id: z.string().max(300),
    selected: z.number().int().min(0).max(3),
  }),
  z.object({
    action: z.literal("generate"),
    slug: z.string().max(120),
    /** One authored card instead of the whole chapter deck. */
    index: z.number().int().min(0).max(29).optional(),
    /** The reader did not know this card: make it due now even if it is already in the deck. */
    missed: z.boolean().optional(),
  }),
  z.object({
    action: z.literal("card"),
    id: z.string().max(300).optional(),
    slug: z.string().max(120).default(""),
    front: z.string().min(3).max(1000),
    back: z.string().min(3).max(3000),
  }),
  z.object({ action: z.literal("rate"), id: z.string().max(300), rating }),
  z.object({ action: z.literal("archive"), id: z.string().max(300) }),
]);
type Question = Article["mcqs"][number];
async function hash(value: string) {
  const bytes = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(value));
  return Array.from(new Uint8Array(bytes))
    .map((n) => n.toString(16).padStart(2, "0"))
    .join("");
}
export async function GET() {
  const viewer = await getViewer();
  if (!viewer.id) return Response.json({ error: "Sign in required" }, { status: 401 });
  const user = { userId: viewer.id };
  const db = getDb();
  const [wrong, deck, history] = await Promise.all([
    db.select().from(mistakes).where(eq(mistakes.owner, user.userId)),
    db
      .select()
      .from(cards)
      .where(and(eq(cards.owner, user.userId), eq(cards.archived, 0))),
    db
      .select()
      .from(attempts)
      .where(eq(attempts.owner, user.userId))
      .orderBy(desc(attempts.createdAt))
      .limit(100),
  ]);
  return Response.json(
    {
      mistakes: wrong.map((row) => ({ ...row, ...JSON.parse(row.data), data: undefined })),
      cards: deck,
      attempts: history.map((row) => ({ ...row, snapshot: JSON.parse(row.snapshot) })),
    },
    { headers: { "Cache-Control": "private, no-store" } },
  );
}
export async function POST(req: Request) {
  const viewer = await getViewer();
  if (!viewer.id) return Response.json({ error: "Sign in required" }, { status: 401 });
  const user = { userId: viewer.id };
  if (req.headers.get("origin") !== new URL(req.url).origin)
    return new Response("Forbidden", { status: 403 });
  try {
    const raw = await req.text();
    if (raw.length > 20000) return new Response("Too large", { status: 413 });
    const input = schema.parse(JSON.parse(raw));
    const db = getDb();
    const now = new Date().toISOString();
    async function record(slug: string, index: number, q: Question, selected: number) {
      const key = await hash(JSON.stringify([q.question, q.options, q.answer]));
      const id = user!.userId + ":" + slug + ":" + key;
      const correct = selected === q.answer;
      await db.insert(attempts).values({
        id: crypto.randomUUID(),
        owner: user!.userId,
        slug,
        questionKey: key,
        questionIndex: index,
        selected,
        correct: correct ? 1 : 0,
        snapshot: JSON.stringify(q),
        createdAt: now,
      });
      if (correct)
        await db.delete(mistakes).where(and(eq(mistakes.id, id), eq(mistakes.owner, user!.userId)));
      else
        await db
          .insert(mistakes)
          .values({
            id,
            owner: user!.userId,
            slug,
            questionIndex: index,
            data: JSON.stringify({ question: q, selected }),
            createdAt: now,
          })
          .onConflictDoUpdate({
            target: mistakes.id,
            set: { data: JSON.stringify({ question: q, selected }), createdAt: now },
          });
      return correct;
    }
    if (input.action === "attempt") {
      const published = await publishedArticle(input.slug);
      if (!published) throw Error("Published topic not found");
      // Only the questions this reader's plan shows can be answered.
      const article = gateArticle(published, viewer.tier);
      if (new Set(input.answers.map((a) => a.index)).size !== input.answers.length)
        throw Error("Duplicate answers");
      if (input.answers.some((answer) => !article.mcqs[answer.index]))
        throw Error("Question not found");
      if (input.attempted?.some((index) => !input.answers.some((answer) => answer.index === index)))
        throw Error("Missing attempted answer");
      for (const answer of input.answers) {
        if (!input.attempted || input.attempted.includes(answer.index))
          await record(input.slug, answer.index, article.mcqs[answer.index], answer.selected);
      }
      const id = user.userId + ":" + input.slug;
      const old = (await db.select().from(progress).where(eq(progress.id, id)))[0];
      const data = old ? JSON.parse(old.data) : {};
      if (input.answers.length === article.mcqs.length)
        data.score = Math.round(
          (input.answers.filter((a) => a.selected === article.mcqs[a.index].answer).length /
            article.mcqs.length) *
            100,
        );
      data.dueAt = data.dueAt || now;
      await db
        .insert(progress)
        .values({ id, owner: user.userId, slug: input.slug, data: JSON.stringify(data) })
        .onConflictDoUpdate({ target: progress.id, set: { data: JSON.stringify(data) } });
      return Response.json({ ok: true, progress: { slug: input.slug, ...data } });
    }
    if (input.action === "mistake") {
      const row = (
        await db
          .select()
          .from(mistakes)
          .where(and(eq(mistakes.id, input.id), eq(mistakes.owner, user.userId)))
      )[0];
      if (!row) throw Error("Question not found");
      const q = JSON.parse(row.data).question as Question;
      const correct = await record(row.slug, row.questionIndex, q, input.selected);
      return Response.json({ correct, question: q });
    }
    if (input.action === "generate") {
      const article = await publishedArticle(input.slug);
      if (!article || article.status !== "published")
        throw Error("Flashcards require a reviewed topic");
      const all = article.flashcards?.length ? article.flashcards : null;
      if (input.index !== undefined && !all?.[input.index]) throw Error("Flashcard not found");
      const authored = all && input.index !== undefined ? [all[input.index]] : all;
      const deck = authored
        ? authored.map((card) => ({
            ...card,
            key: "chapter:" + card.front.trim().replace(/\s+/g, " ").toLowerCase(),
          }))
        : article.pearls.flatMap((pearl, index) =>
            pearl.trim()
              ? [{ front: `${article.topic} — recall ${index + 1}`, back: pearl, key: pearl }]
              : [],
          );
      if (!deck.length) return Response.json({ count: 0 });
      const values = await Promise.all(
        deck.map(async (card) => ({
          id: user.userId + ":" + input.slug + ":" + (await hash(card.key)),
          owner: user.userId,
          slug: input.slug,
          front: card.front,
          back: card.back,
          dueAt: now,
        })),
      );
      if (input.index !== undefined) {
        const query = db.insert(cards).values(values[0]);
        const inserted = await (
          input.missed
            ? query.onConflictDoUpdate({ target: cards.id, set: { dueAt: now, archived: 0 } })
            : query.onConflictDoNothing()
        ).returning({ id: cards.id });
        return Response.json({ count: inserted.length, id: values[0].id });
      }
      // Leave room for default column values in each statement.
      let count = 0;
      for (let offset = 0; offset < values.length; offset += 8) {
        const inserted = await db
          .insert(cards)
          .values(values.slice(offset, offset + 8))
          .onConflictDoNothing()
          .returning({ id: cards.id });
        count += inserted.length;
      }
      return Response.json({ count });
    }

    if (input.action === "card") {
      const id = input.id || crypto.randomUUID();
      if (input.id) {
        const row = (
          await db
            .select()
            .from(cards)
            .where(and(eq(cards.id, id), eq(cards.owner, user.userId)))
        )[0];
        if (!row) throw Error("Card not found");
        await db
          .update(cards)
          .set({ front: input.front, back: input.back, slug: input.slug })
          .where(and(eq(cards.id, id), eq(cards.owner, user.userId)));
      } else
        await db.insert(cards).values({
          id,
          owner: user.userId,
          slug: input.slug,
          front: input.front,
          back: input.back,
          dueAt: now,
        });
      return Response.json({ id });
    }
    const row = (
      await db
        .select()
        .from(cards)
        .where(and(eq(cards.id, input.id), eq(cards.owner, user.userId)))
    )[0];
    if (!row) throw Error("Card not found");
    if (input.action === "archive")
      await db
        .update(cards)
        .set({ archived: 1 })
        .where(and(eq(cards.id, row.id), eq(cards.owner, user.userId)));
    else
      await db
        .update(cards)
        .set({ ...schedule(input.rating, row.intervalDays), reviews: row.reviews + 1 })
        .where(and(eq(cards.id, row.id), eq(cards.owner, user.userId)));
    return Response.json({ ok: true });
  } catch (error) {
    return Response.json(
      { error: error instanceof Error ? error.message : "Study update failed" },
      { status: 400 },
    );
  }
}
