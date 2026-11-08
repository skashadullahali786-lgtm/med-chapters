import { getChatGPTUser } from "@/app/chatgpt-auth";
import { commonsImages, commonsQuery, commonsUserAgent, type CommonsPage } from "@/lib/commons";
import { imageTypes, maxImageBytes, storeMediaImage, type ImageType } from "@/lib/server-media";

/*
 * GET  /api/commons?q=…   search Wikimedia Commons for reusable images (PD, CC0, CC BY, CC BY-SA)
 * POST /api/commons {title}  import one file: re-checks its licence server-side, downloads the
 *                            thumbnail from upload/thumb.wikimedia.org only, stores it privately and
 *                            returns the media URL with its credit.
 */

const headers = { "User-Agent": commonsUserAgent, "Api-User-Agent": commonsUserAgent };

async function pages(params: Record<string, string | number>): Promise<CommonsPage[]> {
  const response = await fetch(commonsQuery(params), { headers }).catch(() => {
    throw Error("Could not reach Wikimedia Commons. Check the connection and try again.");
  });
  if (response.status === 429) throw Error("Wikimedia is busy; try again in a minute.");
  if (!response.ok) throw Error("Wikimedia Commons is unavailable right now.");
  const data = (await response.json()) as { query?: { pages?: Record<string, CommonsPage> } };
  return Object.values(data.query?.pages ?? {});
}

const imageParams = { prop: "imageinfo", iiprop: "url|extmetadata|size|mime", iiurlwidth: 1200 };

export async function GET(req: Request) {
  if (!(await getChatGPTUser()))
    return Response.json({ error: "Sign in required" }, { status: 401 });
  const query = (new URL(req.url).searchParams.get("q") ?? "").trim();
  if (query.length < 2 || query.length > 100)
    return Response.json({ error: "Search with 2–100 characters." }, { status: 400 });
  try {
    const found = await pages({
      action: "query",
      generator: "search",
      gsrsearch: query,
      gsrnamespace: 6,
      gsrlimit: 24,
      ...imageParams,
    });
    return Response.json(commonsImages(found).slice(0, 12), {
      headers: { "Cache-Control": "private, max-age=300" },
    });
  } catch (error) {
    return Response.json({ error: (error as Error).message }, { status: 502 });
  }
}

export async function POST(req: Request) {
  const user = await getChatGPTUser();
  if (!user) return Response.json({ error: "Sign in required" }, { status: 401 });
  if (req.headers.get("origin") !== new URL(req.url).origin)
    return Response.json({ error: "Invalid origin" }, { status: 403 });
  try {
    const input = (await req.json().catch(() => null)) as { title?: unknown } | null;
    const title = typeof input?.title === "string" ? input.title.trim() : "";
    if (!/^File:[^\n|#<>[\]{}]{1,240}$/.test(title)) throw Error("Choose a Commons file.");
    const [image] = commonsImages(await pages({ action: "query", titles: title, ...imageParams }));
    if (!image) throw Error("This file's licence does not allow reuse in published notes.");
    const response = await fetch(image.thumb, { headers }).catch(() => {
      throw Error("Could not reach Wikimedia to download the image.");
    });
    if (!response.ok) throw Error("The image could not be downloaded from Wikimedia.");
    const type = (response.headers.get("content-type") ?? "").split(";")[0].trim();
    if (!(imageTypes as readonly string[]).includes(type))
      throw Error("Wikimedia returned an unsupported image type.");
    if (Number(response.headers.get("content-length") || 0) > maxImageBytes)
      throw Error("This image is larger than 5 MB.");
    const bytes = new Uint8Array(await response.arrayBuffer());
    const stored = await storeMediaImage(
      bytes,
      type as ImageType,
      title.replace(/^File:/, ""),
      user.userId,
    );
    return Response.json({ ...stored, credit: image.credit, caption: image.description });
  } catch (error) {
    return Response.json({ error: (error as Error).message }, { status: 400 });
  }
}
