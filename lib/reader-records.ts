import { and, eq } from "drizzle-orm";
import { getDb } from "@/db";
import { attempts, mistakes, progress } from "@/db/schema";
import type { Article } from "./content";

/**
 * Per-reader records kept in the progress table under reserved slugs starting with "~"
 * (no schema change needed). Chapter slugs never start with "~".
 */
export type RecordKey = "~daily" | "~tests" | "~flags" | "~notes";

export async function readRecord<T>(owner: string, key: RecordKey): Promise<T | undefined> {
  const [row] = await getDb()
    .select()
    .from(progress)
    .where(eq(progress.id, owner + ":" + key));
  return row ? (JSON.parse(row.data) as T) : undefined;
}

export async function writeRecord(owner: string, key: RecordKey, data: unknown) {
  const json = JSON.stringify(data);
  await getDb()
    .insert(progress)
    .values({ id: owner + ":" + key, owner, slug: key, data: json })
    .onConflictDoUpdate({ target: progress.id, set: { data: json } });
}

/** Every reader's record of one kind, for comparisons such as test percentiles. */
export async function allRecords<T>(key: RecordKey): Promise<T[]> {
  const rows = await getDb()
    .select({ data: progress.data })
    .from(progress)
    .where(eq(progress.slug, key));
  return rows.map((row) => JSON.parse(row.data) as T);
}

type Question = Article["mcqs"][number];

export async function questionKey(q: Question) {
  const bytes = await crypto.subtle.digest(
    "SHA-256",
    new TextEncoder().encode(JSON.stringify([q.question, q.options, q.answer])),
  );
  return Array.from(new Uint8Array(bytes))
    .map((n) => n.toString(16).padStart(2, "0"))
    .join("");
}

/**
 * Saves one answer like chapter practice does: a wrong answer goes to Revision → Missed,
 * a right one clears it from there.
 */
export async function recordAnswer(
  owner: string,
  slug: string,
  index: number,
  q: Question,
  selected: number,
) {
  const db = getDb();
  const now = new Date().toISOString();
  const key = await questionKey(q);
  const id = owner + ":" + slug + ":" + key;
  const correct = selected === q.answer;
  await db.insert(attempts).values({
    id: crypto.randomUUID(),
    owner,
    slug,
    questionKey: key,
    questionIndex: index,
    selected,
    correct: correct ? 1 : 0,
    snapshot: JSON.stringify(q),
    createdAt: now,
  });
  if (correct) await db.delete(mistakes).where(and(eq(mistakes.id, id), eq(mistakes.owner, owner)));
  else
    await db
      .insert(mistakes)
      .values({
        id,
        owner,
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
