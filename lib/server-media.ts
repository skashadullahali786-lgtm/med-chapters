import { env } from "cloudflare:workers";
import { getDb } from "@/db";
import { media } from "@/db/schema";

export const maxImageBytes = 5 * 1024 * 1024;
export const imageTypes = ["image/png", "image/jpeg", "image/webp"] as const;
export type ImageType = (typeof imageTypes)[number];

/** True when the bytes really are the claimed PNG, JPEG or WebP image. */
export function imageMatchesType(bytes: Uint8Array, type: string) {
  if (type === "image/png")
    return bytes[0] === 137 && bytes[1] === 80 && bytes[2] === 78 && bytes[3] === 71;
  if (type === "image/jpeg") return bytes[0] === 255 && bytes[1] === 216 && bytes[2] === 255;
  if (type === "image/webp")
    return (
      String.fromCharCode(...bytes.slice(0, 4)) === "RIFF" &&
      String.fromCharCode(...bytes.slice(8, 12)) === "WEBP"
    );
  return false;
}

/** Store a validated image privately in R2 with its D1 metadata row; removes the object if the row fails. */
export async function storeMediaImage(
  bytes: Uint8Array,
  type: ImageType,
  name: string,
  owner: string,
) {
  if (bytes.byteLength > maxImageBytes) throw Error("Maximum image size: 5 MB");
  if (!imageMatchesType(bytes, type)) throw Error("Image format does not match its contents");
  const id = crypto.randomUUID();
  await env.BUCKET!.put("media/" + id, bytes, { httpMetadata: { contentType: type } });
  try {
    await getDb()
      .insert(media)
      .values({
        id,
        owner,
        name: name.slice(0, 200),
        mime: type,
        size: bytes.byteLength,
        createdAt: new Date().toISOString(),
      });
  } catch (error) {
    await env.BUCKET!.delete("media/" + id);
    throw error;
  }
  return { id, url: "/api/media?id=" + id };
}
