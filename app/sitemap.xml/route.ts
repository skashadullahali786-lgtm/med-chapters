import { siteUrl } from "@/lib/brand";
import { publishedLibrary } from "@/lib/server-article";
import { subjectSlug } from "@/lib/subjects";
import { calculators } from "@/lib/calculators";

/** Public pages and every approved chapter, for search engines. */
export async function GET() {
  const chapters = await publishedLibrary();
  const entries = [
    { path: "/", lastmod: undefined as string | undefined },
    ...chapters.map((article) => ({
      path: "/topic/" + article.slug,
      lastmod: article.reviewedAt ?? article.updatedAt,
    })),
    ...[...new Set(chapters.map((article) => subjectSlug(article.subject)))].flatMap((slug) => [
      { path: "/subject/" + slug, lastmod: undefined },
      { path: "/high-yield/" + slug, lastmod: undefined },
    ]),
    { path: "/tools", lastmod: undefined },
    ...calculators.map((item) => ({ path: "/tools/" + item.id, lastmod: undefined })),
    { path: "/about", lastmod: undefined },
    { path: "/premium", lastmod: undefined },
    { path: "/test", lastmod: undefined },
    { path: "/test/grand", lastmod: undefined },
    { path: "/test/images", lastmod: undefined },
    { path: "/contact", lastmod: undefined },
    { path: "/privacy", lastmod: undefined },
    { path: "/terms", lastmod: undefined },
    { path: "/refunds", lastmod: undefined },
    { path: "/shipping", lastmod: undefined },
  ];
  const xml =
    '<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n' +
    entries
      .map(
        ({ path, lastmod }) =>
          `  <url><loc>${siteUrl}${path}</loc>${lastmod ? `<lastmod>${lastmod.slice(0, 10)}</lastmod>` : ""}</url>`,
      )
      .join("\n") +
    "\n</urlset>\n";
  return new Response(xml, {
    headers: {
      "Content-Type": "application/xml; charset=utf-8",
      "Cache-Control": "public, max-age=3600",
    },
  });
}
