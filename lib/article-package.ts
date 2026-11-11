import { unzipSync } from "fflate";
import { z } from "zod";
import { sourceRetrievalSchema } from "./article-evidence";

const maxText = 100000;
const maxImage = 5 * 1024 * 1024;
export const maxPackage = 20 * 1024 * 1024;

const mimeTypes = {
  png: "image/png",
  jpg: "image/jpeg",
  jpeg: "image/jpeg",
  webp: "image/webp",
} as const;
const decoder = new TextDecoder("utf-8", { fatal: true });
const captionSchema = z.object({
  heading: z.string().trim().max(300).default(""),
  caption: z.string().trim().min(1).max(1000),
  /** Source and licence, e.g. "Original illustration". Optional for older packages. */
  credit: z.string().trim().max(200).optional(),
});
const commonsTitle = z
  .string()
  .trim()
  .regex(
    /^File:[^\n|#<>[\]{}]{1,240}$/,
    'Commons images need an exact title such as "File:Gray786.png".',
  );
const captionListSchema = z
  .array(
    z
      .object({
        /** An image file inside the ZIP… */
        file: z.string().trim().min(1).optional(),
        /** …or a Wikimedia Commons file the importer fetches (licence re-checked on import). */
        commons: commonsTitle.optional(),
        after_heading: captionSchema.shape.heading,
        caption: z.string().trim().max(1000).default(""),
        credit: captionSchema.shape.credit,
      })
      .refine((entry) => !!entry.file !== !!entry.commons, "Give either file or commons.")
      .refine((entry) => !entry.file || entry.caption.length > 0, "Give each image a caption."),
  )
  .max(12);

export type CommonsVisual = { name: string; heading: string; caption: string };

function readPackageJson(text: string, name: string): unknown {
  try {
    return JSON.parse(text);
  } catch {
    throw new Error(name + " is not valid JSON.");
  }
}

function readCaptions(text: string, name: string) {
  const value = readPackageJson(text, name);
  const entries = Array.isArray(value) ? captionListSchema.safeParse(value) : null;
  const keyed = entries ? null : z.record(captionSchema).safeParse(value);
  if (entries ? !entries.success : !keyed?.success) {
    throw new Error(
      name + " needs a file (or a Wikimedia Commons title) and a caption for each illustration.",
    );
  }
  const commons: CommonsVisual[] = entries?.success
    ? entries.data.flatMap(({ commons: title, after_heading, caption }) =>
        title
          ? [{ name: title, heading: after_heading.replace(/^#{1,6}\s+/, "").trim(), caption }]
          : [],
      )
    : [];
  const list = entries?.success
    ? entries.data.flatMap(({ file, after_heading, caption, credit }) =>
        file ? [[file, { heading: after_heading, caption, credit }] as const] : [],
      )
    : keyed?.success
      ? Object.entries(keyed.data)
      : [];
  const captions = new Map<string, z.infer<typeof captionSchema>>();
  for (const [file, caption] of list) {
    // "images/01-x.png" and "01-x.png" name the same file: images are matched by file name.
    const key = file.split("/").at(-1)!.toLowerCase();
    if (captions.has(key)) throw new Error(name + " has more than one caption for " + file + ".");
    captions.set(key, { ...caption, heading: caption.heading.replace(/^#{1,6}\s+/, "").trim() });
  }
  if (new Set(commons.map((item) => item.name)).size !== commons.length)
    throw new Error(name + " lists the same Commons image more than once.");
  return { captions, commons };
}

export function readArticlePackage(bytes: Uint8Array) {
  if (bytes.byteLength > maxPackage) throw new Error("Maximum ZIP size: 20 MB.");
  const names = new Map<string, string>();
  let expanded = 0;
  let count = 0;
  const archive = unzipSync(bytes, {
    filter(entry) {
      if (++count > 60) throw new Error("The ZIP contains too many files.");
      if (
        entry.name.includes("\\") ||
        entry.name.startsWith("/") ||
        entry.name.split("/").includes("..")
      ) {
        throw new Error("The ZIP contains an invalid file path.");
      }
      if (entry.name.endsWith("/") || entry.name.startsWith("__MACOSX/")) return false;
      const name = entry.name.split("/").at(-1)!;
      const extension = name.split(".").at(-1)?.toLowerCase() ?? "";
      if (!/^(?:json|md|txt|png|jpe?g|webp)$/.test(extension)) return false;
      if (names.has(name.toLowerCase())) throw new Error("The ZIP contains duplicate filenames.");
      const limit = extension in mimeTypes ? maxImage : maxText;
      if (entry.originalSize > limit || (expanded += entry.originalSize) > maxPackage) {
        throw new Error("ZIP contents exceed the allowed size.");
      }
      names.set(name.toLowerCase(), entry.name);
      return true;
    },
  });
  const entries = [...names];
  const matches = (pattern: RegExp) => entries.filter(([name]) => pattern.test(name));
  const retrievalFiles = matches(/(?:^|[_-])source[_-]retrieval\.json$/);
  const captionFiles = matches(/(?:^|[_-])visual[_-]captions\.json$/);
  if (retrievalFiles.length > 1 || captionFiles.length > 1)
    throw new Error("Use one retrieval file and one captions file per ZIP.");
  const evidenceFiles = matches(/(?:^|[_-])claim[_-]evidence\.json$/);
  const reserved = new Set(
    [...retrievalFiles, ...captionFiles, ...evidenceFiles].map(([name]) => name),
  );
  const documents = entries.filter(
    ([name]) => /\.(json|md|txt)$/.test(name) && !reserved.has(name),
  );
  const preferred = documents.filter(([name]) => /(?:^|[_-])article\.(?:json|md|txt)$/.test(name));
  const candidates = preferred.length ? preferred : documents;
  if (candidates.length !== 1)
    throw new Error("Include one article JSON, Markdown or text file in the ZIP.");

  const text = (path: string) => decoder.decode(archive[path]);
  const source = text(candidates[0][1]);
  const retrievalFile = retrievalFiles[0]?.[1];
  const records = z
    .array(
      z.object({
        source: z.string(),
        locator: z.string(),
        status: z.string(),
        gap: z.string(),
      }),
    )
    .max(30)
    .safeParse(retrievalFile ? readPackageJson(text(retrievalFile), retrievalFile) : []);
  const parsedRetrieval = records.success
    ? sourceRetrievalSchema.safeParse(
        records.data.map((record) =>
          record.status === "Unavailable" && record.locator.trim()
            ? {
                ...record,
                locator: "",
                gap: record.gap.trim() + " Search attempted: " + record.locator.trim(),
              }
            : record,
        ),
      )
    : null;
  if (!parsedRetrieval?.success) {
    throw new Error(
      retrievalFile +
        " needs a valid source, status, section read and retrieval gap for each record.",
    );
  }
  const captionFile = captionFiles[0]?.[1];
  const { captions, commons } = captionFile
    ? readCaptions(text(captionFile), captionFile)
    : { captions: new Map<string, z.infer<typeof captionSchema>>(), commons: [] };
  for (const name of captions.keys()) {
    if (!names.has(name.toLowerCase()) || !/\.(png|jpe?g|webp)$/i.test(name)) {
      throw new Error("A caption refers to an image missing from the ZIP: " + name);
    }
  }
  const images = matches(/\.(png|jpe?g|webp)$/).map(([name, path]) => {
    const caption = captions.get(name);
    const extension = name.split(".").at(-1) as keyof typeof mimeTypes;
    const image = archive[path];
    const signature = (from: number, to: number) =>
      String.fromCharCode(...image.subarray(from, to));
    const valid =
      extension === "png"
        ? image[0] === 137 && signature(1, 4) === "PNG"
        : extension === "webp"
          ? signature(0, 4) === "RIFF" && signature(8, 12) === "WEBP"
          : image[0] === 255 && image[1] === 216;
    if (!valid) throw new Error("Image format does not match its contents: " + name);
    return {
      name,
      bytes: image,
      type: mimeTypes[extension],
      heading: caption?.heading ?? "",
      caption: caption?.caption ?? name.replace(/\.[^.]+$/, "").replace(/[_-]+/g, " "),
      credit: caption?.credit ?? "",
    };
  });
  if (images.length + commons.length > 12)
    throw new Error("Include up to 12 illustrations per ZIP.");
  // Optional evidence rows drafted by the AI; validated and marked "Needs review" on import.
  const evidenceFile = evidenceFiles[0]?.[1];
  const evidence: unknown = evidenceFile ? readPackageJson(text(evidenceFile), evidenceFile) : [];
  return { source, retrieval: parsedRetrieval.data, images, commons, evidence };
}

export function packageHeadings(body: string) {
  return body.split("\n").flatMap((line, index) => {
    const match = /^#{1,3}\s+(.+)$/.exec(line.trim());
    return match ? [{ title: match[1], index }] : [];
  });
}

export function packageImageHeading(
  headings: ReturnType<typeof packageHeadings>,
  requested: string,
) {
  const title = requested.trim().toLowerCase();
  const exact = headings.find((item) => item.title.toLowerCase() === title);
  if (exact) return exact;
  const firstWord = title.match(/^[a-z]{4,}\b/)?.[0];
  const possible = firstWord
    ? headings.filter((item) => item.title.toLowerCase().split(/\W/)[0] === firstWord)
    : [];
  return possible.length === 1 ? possible[0] : undefined;
}

export function placePackageImages(
  body: string,
  images: Array<{ heading: string; caption: string; url: string; credit?: string }>,
) {
  const lines = body.split("\n");
  const placements = new Map<number, string[]>();
  const headings = packageHeadings(body);
  for (const image of images) {
    const heading = packageImageHeading(headings, image.heading)?.index ?? -1;
    const next =
      heading < 0
        ? -1
        : lines.findIndex((line, index) => index > heading && /^#{1,3}\s/.test(line));
    const at = next < 0 ? lines.length : next;
    const credit = (image.credit ?? "").replace(/["\r\n]/g, " ").trim();
    const markdown =
      "![" +
      image.caption.replace(/[\[\]\r\n]/g, " ") +
      "](" +
      image.url +
      (credit ? ` "${credit}"` : "") +
      ")";
    placements.set(at, [...(placements.get(at) ?? []), markdown]);
  }
  return [...lines, ""]
    .flatMap((line, index) =>
      placements.has(index) ? ["", ...placements.get(index)!, "", line] : [line],
    )
    .join("\n")
    .trimEnd();
}
