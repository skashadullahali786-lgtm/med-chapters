import { eq, asc, desc } from "drizzle-orm";
import { getChatGPTUser } from "@/app/chatgpt-auth";
import { articleEvidenceSchema, sourceRetrievalSchema } from "@/lib/article-evidence";
import { reviewSuggestionsSchema } from "@/lib/review-suggestions";
import { getDb } from "@/db";
import { revisions } from "@/db/schema";

export async function GET(request: Request) {
  if (!(await getChatGPTUser()))
    return Response.json({ error: "Sign in required" }, { status: 401 });
  const id = new URL(request.url).searchParams.get("id");
  if (!id || id.length > 100)
    return Response.json({ error: "Invalid article ID" }, { status: 400 });
  const db = getDb();
  const [[entry], [revision]] = await Promise.all([
    db
      .select({ data: revisions.data })
      .from(revisions)
      .where(eq(revisions.articleId, id))
      .orderBy(asc(revisions.createdAt))
      .limit(1),
    db
      .select({ data: revisions.data })
      .from(revisions)
      .where(eq(revisions.articleId, id))
      .orderBy(desc(revisions.createdAt))
      .limit(1),
  ]);
  const snapshot = revision ? JSON.parse(revision.data) : {};
  const evidence = articleEvidenceSchema.parse(snapshot.evidence ?? []);
  const retrieval = sourceRetrievalSchema.parse(snapshot.retrieval ?? []);
  const original = entry ? JSON.parse(entry.data).originalImport : null;
  return Response.json(
    {
      original: typeof original === "string" ? original : null,
      evidence,
      retrieval,
      suggestions: reviewSuggestionsSchema.parse(snapshot.suggestions ?? []),
    },
    { headers: { "Cache-Control": "private, no-store" } },
  );
}
