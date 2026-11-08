import { readStoredValue, useStoredValue, writeStoredValue } from "@/lib/client-state";

const key = "med-chapters:reading-position";
type Position = { slug: string; section: string; version?: number };

export function saveReadingPosition(position: Position) {
  writeStoredValue(key, JSON.stringify(position));
}

function parseReadingPosition(stored: string | null): Position | null {
  try {
    const value = JSON.parse(stored ?? "null");
    return value &&
      typeof value.slug === "string" &&
      /^[a-z0-9-]+$/.test(value.slug) &&
      typeof value.section === "string" &&
      /^section-\d+$/.test(value.section)
      ? {
          slug: value.slug,
          section: value.section,
          version: typeof value.version === "number" ? value.version : undefined,
        }
      : null;
  } catch {
    return null;
  }
}

export function readReadingPosition(): Position | null {
  return parseReadingPosition(readStoredValue(key));
}

/** Last saved reading position; null on the server and during hydration. */
export function useReadingPosition(): Position | null {
  return parseReadingPosition(useStoredValue(key));
}
