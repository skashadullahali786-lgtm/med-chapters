import { z } from "zod";
import { getViewer } from "@/app/viewer";
import { writeRecord } from "@/lib/reader-records";
import { flaggedQuestions } from "@/lib/test-history";
import { questionId } from "@/lib/mock-test";

const noStore = { "Cache-Control": "private, no-store" };

/** The reader's flagged questions ("Review later"). */
export async function GET() {
  const viewer = await getViewer();
  if (!viewer.id) return Response.json({ error: "Sign in required" }, { status: 401 });
  return Response.json({ ids: await flaggedQuestions(viewer.id) }, { headers: noStore });
}

const input = z.object({
  slug: z.string().min(1).max(120),
  index: z.number().int().min(0).max(199),
  flag: z.boolean(),
});

/** Flag or unflag one question; at most 500 are kept. */
export async function POST(req: Request) {
  if (req.headers.get("origin") !== new URL(req.url).origin)
    return new Response("Forbidden", { status: 403 });
  const viewer = await getViewer();
  if (!viewer.id) return Response.json({ error: "Sign in required" }, { status: 401 });
  const parsed = input.safeParse(await req.json().catch(() => null));
  if (!parsed.success) return Response.json({ error: "Invalid question" }, { status: 400 });
  const id = questionId(parsed.data.slug, parsed.data.index);
  const ids = (await flaggedQuestions(viewer.id)).filter((item) => item !== id);
  if (parsed.data.flag) ids.unshift(id);
  await writeRecord(viewer.id, "~flags", { ids: ids.slice(0, 500) });
  return Response.json(
    { ok: true, flagged: parsed.data.flag, count: ids.length },
    { headers: noStore },
  );
}
