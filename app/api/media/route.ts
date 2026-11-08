import { env } from "cloudflare:workers";
import { eq } from "drizzle-orm";
import { getDb } from "@/db";
import { media } from "@/db/schema";
import { getChatGPTUser } from "@/app/chatgpt-auth";
export async function GET(req: Request) {
  if (!(await getChatGPTUser())) return new Response("Unauthorized", { status: 401 });
  const id = new URL(req.url).searchParams.get("id") || "";
  const row = (await getDb().select().from(media).where(eq(media.id, id)))[0];
  if (!row) return new Response("Not found", { status: 404 });
  const file = await env.BUCKET!.get("media/" + id);
  return file
    ? new Response(file.body, {
        headers: {
          "Content-Type": row.mime,
          "Cache-Control": "private, max-age=3600",
          "X-Content-Type-Options": "nosniff",
        },
      })
    : new Response("Not found", { status: 404 });
}
export async function POST(req: Request) {
  const user = await getChatGPTUser();
  if (!user) return new Response("Unauthorized", { status: 401 });
  if (req.headers.get("origin") !== new URL(req.url).origin)
    return new Response("Forbidden", { status: 403 });
  try {
    if (Number(req.headers.get("content-length") || 0) > 5500000)
      throw Error("Maximum image size: 5 MB");
    const form = await req.formData();
    const file = form.get("file");
    if (
      !(file instanceof File) ||
      file.size > 5 * 1024 * 1024 ||
      !["image/png", "image/jpeg", "image/webp"].includes(file.type)
    )
      throw Error("Use PNG, JPG or WebP up to 5 MB");
    const bytes = new Uint8Array(await file.arrayBuffer());
    const valid =
      file.type === "image/png"
        ? bytes[0] === 137 && bytes[1] === 80 && bytes[2] === 78 && bytes[3] === 71
        : file.type === "image/jpeg"
          ? bytes[0] === 255 && bytes[1] === 216 && bytes[2] === 255
          : String.fromCharCode(...bytes.slice(0, 4)) === "RIFF" &&
            String.fromCharCode(...bytes.slice(8, 12)) === "WEBP";
    if (!valid) throw Error("Image format does not match its contents");
    if (form.get("original") !== "true") throw Error("Confirm permission to use this illustration");
    const id = crypto.randomUUID();
    await env.BUCKET!.put("media/" + id, bytes, { httpMetadata: { contentType: file.type } });
    try {
      await getDb().insert(media).values({
        id,
        owner: user.userId,
        name: file.name,
        mime: file.type,
        size: file.size,
        createdAt: new Date().toISOString(),
      });
    } catch (error) {
      await env.BUCKET!.delete("media/" + id);
      throw error;
    }
    return Response.json({ id, url: "/api/media?id=" + id });
  } catch (error) {
    return Response.json(
      { error: error instanceof Error ? error.message : "Upload failed" },
      { status: 400 },
    );
  }
}
