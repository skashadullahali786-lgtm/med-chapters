import type { Article } from "./content";
import { parseBlocks, safeImage, tileImages } from "./blocks";

export type ImageQuestion = {
  source: string;
  credit?: string;
  slug: string;
  chapter: string;
  options: string[];
  answer: number;
};

function random(seed: number) {
  let state = seed >>> 0 || 1;
  return () => {
    state = (state + 0x6d2b79f5) >>> 0;
    let t = state;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/**
 * "Name this": a photo from the notes with its caption and three other captions as options
 * (same subject first). Needs at least four photos with different captions.
 */
export function imageQuiz(library: Article[], seed: number, count = 10): ImageQuestion[] {
  const next = random(seed);
  const shuffle = <T>(items: T[]) => {
    const copy = [...items];
    for (let i = copy.length - 1; i > 0; i--) {
      const j = Math.floor(next() * (i + 1));
      [copy[i], copy[j]] = [copy[j], copy[i]];
    }
    return copy;
  };
  const seen = new Set<string>();
  const photos = library.flatMap((article) =>
    parseBlocks(article.body)
      .flatMap(tileImages)
      .filter((image) => safeImage(image.source) && image.caption.trim().length >= 3)
      .filter((image) => {
        const key = image.caption.trim().toLowerCase();
        if (seen.has(key)) return false;
        seen.add(key);
        return true;
      })
      .map((image) => ({ ...image, caption: image.caption.trim(), article })),
  );
  if (photos.length < 4) return [];
  return shuffle(photos)
    .slice(0, count)
    .map((photo) => {
      const others = shuffle(photos.filter((item) => item !== photo)).sort(
        (a, b) =>
          Number(b.article.subject === photo.article.subject) -
          Number(a.article.subject === photo.article.subject),
      );
      const options = shuffle([photo.caption, ...others.slice(0, 3).map((item) => item.caption)]);
      return {
        source: photo.source,
        ...(photo.credit ? { credit: photo.credit } : {}),
        slug: photo.article.slug,
        chapter: photo.article.title,
        options,
        answer: options.indexOf(photo.caption),
      };
    });
}
