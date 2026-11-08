import type { Article } from "./content";

/*
 * Connections between chapters.
 *
 * Notes link to other topics with [[slug]] or [[slug|label]]. Articles may also list
 * `prerequisites` (slugs). From these, every topic gets "Builds on", "Leads to" and
 * "Mentioned in" lists, using only topics present in the reader's (approved) library.
 */

export const topicLinkPattern = /\[\[([a-z0-9]+(?:-[a-z0-9]+)*)(?:\|([^\]\n]{1,80}))?\]\]/g;

/** Slugs linked from a Markdown body, in order of first appearance. */
export function linkedSlugs(body: string): string[] {
  return [...new Set([...body.matchAll(topicLinkPattern)].map((match) => match[1]))];
}

export type Connections = { buildsOn: Article[]; leadsTo: Article[]; mentionedIn: Article[] };

export function topicConnections(article: Article, library: Article[]): Connections {
  const bySlug = new Map(library.map((item) => [item.slug, item]));
  const others = library.filter((item) => item.slug !== article.slug);
  const buildsOn = (article.prerequisites ?? []).flatMap((slug) =>
    slug !== article.slug && bySlug.has(slug) ? [bySlug.get(slug)!] : [],
  );
  const leadsTo = others.filter((item) => item.prerequisites?.includes(article.slug));
  const shown = new Set([...buildsOn, ...leadsTo].map((item) => item.slug));
  const mentionedIn = others.filter(
    (item) => !shown.has(item.slug) && linkedSlugs(item.body).includes(article.slug),
  );
  return { buildsOn, leadsTo, mentionedIn };
}
