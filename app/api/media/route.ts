import { env } from "cloudflare:workers";
import { eq } from "drizzle-orm";
import { getDb } from "@/db";
import { media } from "@/db/schema";
import {
  imageMatchesType,
  imageTypes,
  maxImageBytes,
  storeMediaImage,
  type ImageType,
} from "@/lib/server-media";
import { getChatGPTUser } from "@/app/chatgpt-auth";
import { getViewer } from "@/app/viewer";
import { gateArticle, mediaIds } from "@/lib/gating";
import { publishedLibrary } from "@/lib/server-article";
import { dailyQuestion } from "@/lib/daily";
export async function GET(req: Request) {
  const id = new URL(req.url).searchParams.get("id") || "";
  const editor = await getChatGPTUser();
  // Readers may load an image only when an approved chapter shows it to their plan.
  if (!editor) {
    const viewer = await getViewer();
    const library = await publishedLibrary();
    // Visible: images in the notes or questions this plan shows, or in today's free question.
    const visible =
      library.some((article) => {
        const gated = gateArticle(article, viewer.tier);
        return mediaIds([gated.body, ...gated.mcqs.map((q) => q.image ?? "")].join("\n")).includes(
          id,
        );
      }) || mediaIds(dailyQuestion(library)?.image ?? "").includes(id);
    if (!visible) return new Response("Not found", { status: 404 });
  }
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
      file.size > maxImageBytes ||
      !(imageTypes as readonly string[]).includes(file.type)
    )
      throw Error("Use PNG, JPG or WebP up to 5 MB");
    if (form.get("original") !== "true") throw Error("Confirm permission to use this illustration");
    const bytes = new Uint8Array(await file.arrayBuffer());
    if (!imageMatchesType(bytes, file.type))
      throw Error("Image format does not match its contents");
    return Response.json(
      await storeMediaImage(bytes, file.type as ImageType, file.name, user.userId),
    );
  } catch (error) {
    return Response.json(
      { error: error instanceof Error ? error.message : "Upload failed" },
      { status: 400 },
    );
  }
}
