import { getViewer } from "@/app/viewer";
import { readRecord, writeRecord } from "@/lib/reader-records";
import { chapterNotesSchema, type NotesRecord } from "@/lib/reader-notes";

const noStore = { "Cache-Control": "private, no-store" };

/** The reader's highlights and notes: one chapter (?slug=) or all of them. */
export async function GET(req: Request) {
  const viewer = await getViewer();
  if (!viewer.id) return Response.json({ error: "Sign in required" }, { status: 401 });
  const all = (await readRecord<NotesRecord>(viewer.id, "~notes")) ?? {};
  const slug = new URL(req.url).searchParams.get("slug");
  return Response.json(slug ? (all[slug] ?? null) : all, { headers: noStore });
}

/** Replace one chapter's highlights and notes (an empty list removes the chapter). */
export async function PUT(req: Request) {
  if (req.headers.get("origin") !== new URL(req.url).origin)
    return new Response("Forbidden", { status: 403 });
  const viewer = await getViewer();
  if (!viewer.id) return Response.json({ error: "Sign in required" }, { status: 401 });
  let body: unknown = null;
  try {
    body = JSON.parse((await req.text()).slice(0, 300_000));
  } catch {
    /* Reported as invalid below. */
  }
  const parsed = chapterNotesSchema.safeParse(body);
  if (!parsed.success) return Response.json({ error: "Invalid notes" }, { status: 400 });
  const { slug, ...chapter } = parsed.data;
  const all = (await readRecord<NotesRecord>(viewer.id, "~notes")) ?? {};
  if (chapter.items.length) all[slug] = { ...chapter, updatedAt: new Date().toISOString() };
  else delete all[slug];
  // Keep the 200 most recently changed chapters.
  const kept = Object.fromEntries(
    Object.entries(all)
      .sort((a, b) => b[1].updatedAt.localeCompare(a[1].updatedAt))
      .slice(0, 200),
  );
  await writeRecord(viewer.id, "~notes", kept);
  return Response.json({ ok: true }, { headers: noStore });
}
