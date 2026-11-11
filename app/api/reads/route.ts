import { sql } from "drizzle-orm";
import { z } from "zod";
import { getDb } from "@/db";
import { chapterReads } from "@/db/schema";
import { publishedLibrary } from "@/lib/server-article";
import { indiaDay } from "@/lib/reminders";

const input = z.object({
  slug: z.string().min(1).max(120),
  /** Sent when the reader leaves: how far down the chapter they got (0–100). */
  depth: z.number().int().min(0).max(100).optional(),
});

/**
 * Anonymous reading counts for the owner dashboard: one view per page load, and how far down the
 * page the reader got when they left. No reader id is stored.
 */
export async function POST(req: Request) {
  const origin = req.headers.get("origin");
  if (origin && origin !== new URL(req.url).origin) return new Response(null, { status: 403 });
  const parsed = input.safeParse(await req.json().catch(() => null));
  if (!parsed.success) return new Response(null, { status: 400 });
  const { slug, depth } = parsed.data;
  if (!(await publishedLibrary()).some((article) => article.slug === slug))
    return new Response(null, { status: 404 });
  const day = indiaDay(new Date()).date;
  const finished = depth !== undefined && depth >= 90 ? 1 : 0;
  await getDb()
    .insert(chapterReads)
    .values({
      id: slug + "|" + day,
      slug,
      day,
      views: depth === undefined ? 1 : 0,
      depthSum: depth ?? 0,
      depthCount: depth === undefined ? 0 : 1,
      finished,
    })
    .onConflictDoUpdate({
      target: chapterReads.id,
      set:
        depth === undefined
          ? { views: sql`${chapterReads.views} + 1` }
          : {
              depthSum: sql`${chapterReads.depthSum} + ${depth}`,
              depthCount: sql`${chapterReads.depthCount} + 1`,
              finished: sql`${chapterReads.finished} + ${finished}`,
            },
    });
  return new Response(null, { status: 204 });
}
