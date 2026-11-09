import { getViewer } from "@/app/viewer";
import { getDb } from "@/db";
import { progress } from "@/db/schema";
import { eq } from "drizzle-orm";
import { z } from "zod";
import { schedule } from "@/lib/learning";
const patch = z.object({
  // Slugs starting with "~" are reserved for reader records (streak, test history).
  slug: z.string().min(1).max(120).regex(/^[^~]/),
  bookmarked: z.boolean().optional(),
  completed: z.boolean().optional(),
  score: z.number().min(0).max(100).nullable().optional(),
  rating: z.enum(["again", "hard", "good", "easy"]).optional(),
});
export async function GET() {
  const viewer = await getViewer();
  if (!viewer.id) return Response.json([]);
  const user = { userId: viewer.id };
  return Response.json(
    (await getDb().select().from(progress).where(eq(progress.owner, user.userId)))
      .filter((row) => !row.slug.startsWith("~"))
      .map((row) => ({
        slug: row.slug,
        ...JSON.parse(row.data),
      })),
    { headers: { "Cache-Control": "private, no-store" } },
  );
}
export async function POST(req: Request) {
  const viewer = await getViewer();
  if (!viewer.id) return new Response("Sign in required", { status: 401 });
  const user = { userId: viewer.id };
  if (req.headers.get("origin") !== new URL(req.url).origin)
    return new Response("Forbidden", { status: 403 });
  try {
    const input = patch.parse(await req.json());
    const db = getDb();
    const id = user.userId + ":" + input.slug;
    const old = (await db.select().from(progress).where(eq(progress.id, id)))[0];
    const data = old ? JSON.parse(old.data) : {};
    for (const key of ["bookmarked", "completed", "score"] as const)
      if (input[key] !== undefined) data[key] = input[key];
    if (input.rating) Object.assign(data, schedule(input.rating, data.intervalDays || 0));
    else if (input.completed && (!data.dueAt || new Date(data.dueAt).getTime() <= Date.now()))
      Object.assign(data, schedule("good", data.intervalDays || 0));
    await db
      .insert(progress)
      .values({ id, owner: user.userId, slug: input.slug, data: JSON.stringify(data) })
      .onConflictDoUpdate({ target: progress.id, set: { data: JSON.stringify(data) } });
    return Response.json({ slug: input.slug, ...data });
  } catch (error) {
    return Response.json(
      { error: error instanceof Error ? error.message : "Invalid progress" },
      { status: 400 },
    );
  }
}
