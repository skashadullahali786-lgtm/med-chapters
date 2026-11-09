import { and, eq, inArray, isNotNull, ne, sql } from "drizzle-orm";
import { getDb } from "@/db";
import { articles, revisions } from "@/db/schema";
import { seed, type Article } from "./content";

type Row = typeof articles.$inferSelect;

function publishedSnapshot(row: Row): Article {
  return {
    assignedReviewer: "",
    reviewDueAt: "",
    ...JSON.parse(row.data),
    status: "published",
    version: row.version,
    id: row.id,
    reviewer: row.reviewer,
    reviewedAt: row.reviewedAt,
  };
}

async function readerArticles(slug?: string): Promise<Article[]> {
  const db = getDb();
  const rows = await db
    .select()
    .from(articles)
    .where(
      and(
        ne(articles.status, "deleted"),
        isNotNull(articles.reviewedAt),
        slug ? eq(articles.slug, slug) : undefined,
      ),
    );
  const drafts = rows.filter((row) => row.status !== "published");
  const approvals = drafts.length
    ? await db
        .select({
          articleId: revisions.articleId,
          data: revisions.data,
        })
        .from(revisions)
        .innerJoin(articles, eq(articles.id, revisions.articleId))
        .where(
          and(
            inArray(
              revisions.articleId,
              drafts.map((row) => row.id),
            ),
            sql`json_extract(${revisions.data}, '$.status') = 'published'`,
            sql`json_extract(${revisions.data}, '$.reviewedAt') = ${articles.reviewedAt}`,
          ),
        )
    : [];
  const approved = new Map(approvals.map((row) => [row.articleId, JSON.parse(row.data) as Row]));
  return rows.flatMap((row) => {
    const snapshot = row.status === "published" ? row : approved.get(row.id);
    return snapshot ? [publishedSnapshot({ ...snapshot, id: row.id })] : [];
  });
}

export async function publishedArticle(slug: string): Promise<Article | null> {
  return (
    (await readerArticles(slug))[0] ?? (import.meta.env.DEV && slug === seed.slug ? seed : null)
  );
}

export async function publishedLibrary(): Promise<Article[]> {
  return readerArticles();
}
