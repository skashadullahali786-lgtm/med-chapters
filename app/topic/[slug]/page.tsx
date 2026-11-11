import { subjectSlug } from "@/lib/subjects";
import { brandName, siteUrl } from "@/lib/brand";
import { notFound } from "next/navigation";
import { publishedArticle as getArticle } from "@/lib/server-article";
import { gateArticle } from "@/lib/gating";
import { getViewer, summarize } from "@/app/viewer";
import Workspace from "@/app/workspace";
export const dynamic = "force-dynamic";
export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }) {
  const a = await getArticle((await params).slug);
  if (!a) return { title: "Topic not found", robots: { index: false } };
  return {
    title: `${a.title} · ${brandName}`,
    description: a.summary,
    alternates: { canonical: "/topic/" + a.slug },
    openGraph: {
      title: a.title,
      description: a.summary,
      type: "article",
      url: "/topic/" + a.slug,
      images: ["/med-chapters.png"],
    },
    twitter: { card: "summary_large_image", title: a.title, description: a.summary },
  };
}
export default async function Topic({ params }: { params: Promise<{ slug: string }> }) {
  const a = await getArticle((await params).slug);
  if (!a) notFound();
  const viewer = await getViewer();
  // Trimmed on the server: hidden sections and questions never reach the browser.
  // Who wrote and reviewed the chapter, and when, for search engines (medical content signal).
  const structured = {
    "@context": "https://schema.org",
    "@type": "MedicalWebPage",
    headline: a.title,
    description: a.summary,
    url: `${siteUrl}/topic/${a.slug}`,
    inLanguage: "en",
    audience: { "@type": "MedicalAudience", audienceType: "Medical students and doctors" },
    about: { "@type": "MedicalEntity", name: a.topic },
    ...(a.reviewedAt
      ? {
          lastReviewed: a.reviewedAt.slice(0, 10),
          // Names appear only on the About page; chapters credit the site.
          author: { "@type": "Organization", name: brandName, url: siteUrl + "/about" },
          reviewedBy: { "@type": "Organization", name: brandName, url: siteUrl + "/about" },
        }
      : {}),
    publisher: { "@type": "Organization", name: brandName, url: siteUrl },
  };
  // Breadcrumbs in search results: Med Chapters › Subject › Chapter.
  const breadcrumbs = {
    "@context": "https://schema.org",
    "@type": "BreadcrumbList",
    itemListElement: [
      { "@type": "ListItem", position: 1, name: brandName, item: siteUrl },
      {
        "@type": "ListItem",
        position: 2,
        name: a.subject,
        item: `${siteUrl}/subject/${subjectSlug(a.subject)}`,
      },
      { "@type": "ListItem", position: 3, name: a.title, item: `${siteUrl}/topic/${a.slug}` },
    ],
  };
  return (
    <>
      <Workspace initialArticle={gateArticle(a, viewer.tier)} viewer={summarize(viewer)} />
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(breadcrumbs).replace(/</g, "\\u003c") }}
      />
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(structured).replace(/</g, "\\u003c") }}
      />
    </>
  );
}
