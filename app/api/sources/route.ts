import { env } from "cloudflare:workers";
import { getChatGPTUser } from "@/app/chatgpt-auth";
import { getDb } from "@/db";
import { sources } from "@/db/schema";
import { and, eq } from "drizzle-orm";
export async function GET(req: Request) {
  const u = await getChatGPTUser();
  if (!u) return new Response("Unauthorized", { status: 401 });
  const id = new URL(req.url).searchParams.get("id");
  if (!id)
    return Response.json(await getDb().select().from(sources).where(eq(sources.owner, u.userId)));
  const row = (
    await getDb()
      .select()
      .from(sources)
      .where(and(eq(sources.id, id), eq(sources.owner, u.userId)))
  )[0];
  if (!row) return new Response("Not found", { status: 404 });
  const obj = await env.BUCKET!.get(id);
  if (!obj) return new Response("Not found", { status: 404 });
  return new Response(obj.body, {
    headers: {
      "Content-Type": row.mime,
      "Content-Disposition": `attachment; filename="${encodeURIComponent(row.name)}"`,
      "Cache-Control": "private, no-store",
      "X-Content-Type-Options": "nosniff",
    },
  });
}
export async function POST(req: Request) {
  const u = await getChatGPTUser();
  if (!u) return new Response("Unauthorized", { status: 401 });
  if (req.headers.get("origin") !== new URL(req.url).origin)
    return new Response("Forbidden", { status: 403 });
  if (Number(req.headers.get("content-length") || 0) > 22000000)
    return new Response("Maximum 20 MB", { status: 413 });
  try {
    const form = await req.formData();
    const file = form.get("file");
    if (
      !(file instanceof File) ||
      file.size > 20 * 1024 * 1024 ||
      !["image/jpeg", "image/png", "application/pdf"].includes(file.type)
    )
      throw Error("Use JPG, PNG or PDF up to 20 MB");
    const id = crypto.randomUUID();
    await env.BUCKET!.put(id, file.stream(), { httpMetadata: { contentType: file.type } });
    const row = {
      id,
      owner: u.userId,
      name: file.name,
      subject: String(form.get("subject") || "ENT").slice(0, 100),
      topic: String(form.get("topic") || "Unassigned").slice(0, 100),
      mime: file.type,
      size: file.size,
      createdAt: new Date().toISOString(),
    };
    try {
      await getDb().insert(sources).values(row);
    } catch (e) {
      await env.BUCKET!.delete(id);
      throw e;
    }
    return Response.json(row);
  } catch (e) {
    return Response.json(
      { error: e instanceof Error ? e.message : "Upload failed" },
      { status: 400 },
    );
  }
}
