/*
 * Free-to-reuse images from Wikimedia Commons.
 *
 * Only public-domain, CC0, CC BY and CC BY-SA files are offered. Every imported image carries a
 * credit in the TASL style the licences ask for: author · licence · source page.
 */

export const commonsUserAgent =
  "MedChapters/0.1 (https://med-chapters.med-chapters.workers.dev/; educational notes editor)";

type Meta = Record<string, { value?: string } | undefined>;
export type CommonsPage = {
  title: string;
  index?: number;
  imageinfo?: Array<{
    url: string;
    thumburl?: string;
    thumbwidth?: number;
    thumbheight?: number;
    descriptionurl: string;
    mime?: string;
    size?: number;
    extmetadata?: Meta;
  }>;
};

export type CommonsImage = {
  title: string;
  thumb: string;
  width: number;
  height: number;
  licence: string;
  author: string;
  description: string;
  page: string;
  credit: string;
};

const text = (value?: string) =>
  (value ?? "")
    .replace(/<[^>]+>/g, " ")
    .replace(/&nbsp;/g, " ")
    .replace(/&amp;/g, "&")
    .replace(/&quot;/g, '"')
    .replace(/&#0?39;/g, "'")
    .replace(/\s+/g, " ")
    .trim();

/** Licence short name if the file may be reused in published notes, otherwise null. */
export function reusableLicence(meta: Meta = {}): string | null {
  const code = text(meta.License?.value).toLowerCase();
  const short = text(meta.LicenseShortName?.value);
  const label = short.toLowerCase();
  if (
    meta.NonFree?.value === "true" ||
    /\b(nc|nd)\b|non-?commercial|no ?deriv/.test(label + " " + code)
  )
    return null;
  if (code.startsWith("pd") || label.startsWith("public domain")) return short || "Public domain";
  if (code === "cc0" || label.startsWith("cc0")) return short || "CC0";
  if (/^cc-by(-sa)?-\d/.test(code) || /^cc by(-sa)? \d/.test(label)) return short;
  return null;
}

/** "Author · Licence · commons.wikimedia.org/wiki/File:…", kept within the 200-character credit field. */
export function commonsCredit(title: string, licence: string, author: string) {
  const page = "commons.wikimedia.org/wiki/" + title.replace(/ /g, "_");
  const rest = ` · ${licence} · ${page}`;
  const who = (author || "Unknown author").replace(/["\n]/g, "'");
  const room = Math.max(12, 200 - rest.length);
  return ((who.length > room ? who.slice(0, room - 1).trimEnd() + "…" : who) + rest).slice(0, 200);
}

export function commonsImages(pages: CommonsPage[]): CommonsImage[] {
  return pages
    .slice()
    .sort((a, b) => (a.index ?? 0) - (b.index ?? 0))
    .flatMap((page) => {
      const info = page.imageinfo?.[0];
      if (!info?.thumburl || !/^https:\/\/(upload|thumb)\.wikimedia\.org\//.test(info.thumburl))
        return [];
      if (!/^image\/(png|jpeg|svg\+xml|webp|tiff)$/.test(info.mime ?? "")) return [];
      const meta = info.extmetadata ?? {};
      const licence = reusableLicence(meta);
      if (!licence) return [];
      const author = text(meta.Artist?.value) || text(meta.Credit?.value);
      return [
        {
          title: page.title,
          thumb: info.thumburl,
          width: info.thumbwidth ?? 0,
          height: info.thumbheight ?? 0,
          licence,
          author,
          description: text(meta.ImageDescription?.value).slice(0, 300),
          page: info.descriptionurl,
          credit: commonsCredit(page.title, licence, author),
        },
      ];
    });
}

export function commonsQuery(params: Record<string, string | number>) {
  return (
    "https://commons.wikimedia.org/w/api.php?" +
    new URLSearchParams(
      Object.entries({ ...params, format: "json", formatversion: "1", origin: "*" }).map(
        ([key, value]) => [key, String(value)],
      ),
    ).toString()
  );
}
