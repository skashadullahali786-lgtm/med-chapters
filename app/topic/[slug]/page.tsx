import { brandName } from "@/lib/brand";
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
    openGraph: { title: a.title, description: a.summary, type: "article" },
  };
}
export default async function Topic({ params }: { params: Promise<{ slug: string }> }) {
  const a = await getArticle((await params).slug);
  if (!a) notFound();
  const viewer = await getViewer();
  // Trimmed on the server: hidden sections and questions never reach the browser.
  return <Workspace initialArticle={gateArticle(a, viewer.tier)} viewer={summarize(viewer)} />;
}
