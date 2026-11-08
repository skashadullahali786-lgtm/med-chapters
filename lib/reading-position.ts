const key = "med-chapters:reading-position";
type Position = { slug: string; section: string; version?: number };

export function saveReadingPosition(position: Position) {
  try {
    localStorage.setItem(key, JSON.stringify(position));
  } catch {
    /* Storage is optional. */
  }
}

export function readReadingPosition(): Position | null {
  try {
    const value = JSON.parse(localStorage.getItem(key) ?? "null");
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
