import { eq, and, desc, gte } from "drizzle-orm";
import { z } from "zod";
import { getDb } from "@/db";
import { corrections } from "@/db/schema";
import { getChatGPTUser } from "@/app/chatgpt-auth";
import { getViewer } from "@/app/viewer";
const schema = z.discriminatedUnion("action", [
  z.object({
    action: z.literal("report"),
    slug: z.string().min(1).max(120),
    message: z.string().min(10).max(3000),
  }),
  z.object({
    action: z.literal("resolve"),
    id: z.string().max(100),
    resolution: z.string().min(5).max(3000),
  }),
]);
export async function GET() {
  const user = await getChatGPTUser();
  if (!user) return new Response("Unauthorized", { status: 401 });
  return Response.json(
    await getDb().select().from(corrections).orderBy(desc(corrections.createdAt)).limit(200),
    { headers: { "Cache-Control": "private, no-store" } },
  );
}
export async function POST(req: Request) {
  // Any signed-in reader may report an error; only editors may resolve reports.
  const viewer = await getViewer();
  const user = viewer.id ? { userId: viewer.id } : null;
  if (!user) return new Response("Unauthorized", { status: 401 });
  if (req.headers.get("origin") !== new URL(req.url).origin)
    return new Response("Forbidden", { status: 403 });
  try {
    const text = await req.text();
    if (text.length > 5000) throw Error("Report too large");
    const input = schema.parse(JSON.parse(text));
    const db = getDb();
    if (input.action === "report") {
      // A few reports per reader per day keeps the editors' queue free of spam.
      const since = new Date(Date.now() - 86400000).toISOString();
      const recent = await db
        .select({ id: corrections.id })
        .from(corrections)
        .where(and(eq(corrections.owner, user.userId), gte(corrections.createdAt, since)));
      if (recent.length >= 10) throw Error("Thanks! You've sent many reports today; try tomorrow.");
      await db.insert(corrections).values({
        id: crypto.randomUUID(),
        owner: user.userId,
        slug: input.slug,
        message: input.message,
        createdAt: new Date().toISOString(),
      });
    } else {
      if (!(await getChatGPTUser())) return new Response("Unauthorized", { status: 401 });
      const result = await db
        .update(corrections)
        .set({
          status: "resolved",
          resolution: input.resolution,
          resolvedAt: new Date().toISOString(),
        })
        .where(eq(corrections.id, input.id))
        .returning();
      if (!result.length) return new Response("Not found", { status: 404 });
    }
    return Response.json({ ok: true });
  } catch (error) {
    return Response.json(
      { error: error instanceof Error ? error.message : "Invalid report" },
      { status: 400 },
    );
  }
}
