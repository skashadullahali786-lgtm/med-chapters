"use client";

import { Images } from "lucide-react";
import { safeImage, type ImageItem } from "@/lib/blocks";
import NoteImage from "./note-image";

/**
 * One image tile in the notes: collapsed to a slim bar with thumbnails so the text stays compact.
 * Opening it shows every photo in the tile, swipeable when there are several.
 */
export default function PhotoTile({ id, images }: { id: string; images: ImageItem[] }) {
  const shown = images.filter((item) => safeImage(item.source));
  if (!shown.length)
    return <p>{images.map((item) => item.caption).join(" · ") || "Image unavailable"}</p>;
  const first = shown[0];
  return (
    <details className="photo-tile" id={id}>
      <summary>
        <span className="photo-tile-thumbs" aria-hidden="true">
          {shown.slice(0, 3).map((item) => (
            <img key={item.source} src={item.source} alt="" loading="lazy" />
          ))}
        </span>
        <span className="photo-tile-text">
          <strong>{first.caption || "Illustration"}</strong>
          <span>
            <Images size={13} aria-hidden="true" />{" "}
            {shown.length === 1 ? "1 photo" : `${shown.length} photos`} · tap to view
          </span>
        </span>
      </summary>
      <div className={shown.length > 1 ? "photo-tile-strip" : undefined}>
        {shown.map((item, index) => (
          <NoteImage
            key={item.source + index}
            source={item.source}
            caption={
              (shown.length > 1 ? `${index + 1}/${shown.length} · ` : "") +
              (item.caption || "Medical illustration")
            }
            credit={item.credit}
          />
        ))}
      </div>
    </details>
  );
}

/** Stable id for a tile, the same wherever the chapter body is parsed. */
export function photoTileId(images: ImageItem[]) {
  let hash = 0;
  for (const char of images.map((item) => item.source + item.caption).join("|"))
    hash = (hash * 31 + char.charCodeAt(0)) | 0;
  return "photo-" + (hash >>> 0).toString(36);
}

/** Opens a photo tile from elsewhere (the side gallery) and scrolls it into view. */
export function openPhotoTile(id: string) {
  const tile = document.getElementById(id);
  if (!(tile instanceof HTMLDetailsElement)) return;
  tile.open = true;
  tile.scrollIntoView({ behavior: "smooth", block: "start" });
}
