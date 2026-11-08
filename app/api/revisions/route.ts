import { getChatGPTUser } from "@/app/chatgpt-auth";
import { getDb } from "@/db";
import { revisions } from "@/db/schema";
import { eq, desc } from "drizzle-orm";
export async function GET(req: Request) {
  if (!(await getChatGPTUser())) return new Response("Unauthorized", { status: 401 });
  const id = new URL(req.url).searchParams.get("id");
  if (!id) return Response.json([]);
  const history = await getDb()
    .select()
    .from(revisions)
    .where(eq(revisions.articleId, id))
    .orderBy(desc(revisions.createdAt));
  return Response.json(
    history.map((row) => {
      const {
        originalImport: _original,
        evidence: _evidence,
        retrieval: _retrieval,
        suggestions: _suggestions,
        ...snapshot
      } = JSON.parse(row.data);
      return { ...row, data: JSON.stringify(snapshot) };
    }),
    { headers: { "Cache-Control": "private, no-store" } },
  );
}
