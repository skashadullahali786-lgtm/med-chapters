import { eq, and, desc } from "drizzle-orm";
import { z } from "zod";
import { getDb } from "@/db";
import { corrections } from "@/db/schema";
import { getChatGPTUser } from "@/app/chatgpt-auth";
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
    await getDb()
      .select()
      .from(corrections)
      .where(eq(corrections.owner, user.userId))
      .orderBy(desc(corrections.createdAt)),
    { headers: { "Cache-Control": "private, no-store" } },
  );
}
export async function POST(req: Request) {
  const user = await getChatGPTUser();
  if (!user) return new Response("Unauthorized", { status: 401 });
  if (req.headers.get("origin") !== new URL(req.url).origin)
    return new Response("Forbidden", { status: 403 });
  try {
    const text = await req.text();
    if (text.length > 5000) throw Error("Report too large");
    const input = schema.parse(JSON.parse(text));
    const db = getDb();
    if (input.action === "report") {
      await db.insert(corrections).values({
        id: crypto.randomUUID(),
        owner: user.userId,
        slug: input.slug,
        message: input.message,
        createdAt: new Date().toISOString(),
      });
    } else {
      const result = await db
        .update(corrections)
        .set({
          status: "resolved",
          resolution: input.resolution,
          resolvedAt: new Date().toISOString(),
        })
        .where(and(eq(corrections.id, input.id), eq(corrections.owner, user.userId)))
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
