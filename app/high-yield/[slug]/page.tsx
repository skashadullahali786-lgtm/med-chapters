import { notFound } from "next/navigation";
import { Lock } from "lucide-react";
import { brandName } from "@/lib/brand";
import { publishedLibrary } from "@/lib/server-article";
import { subjectSlug } from "@/lib/subjects";
import { withoutCitations } from "@/lib/daily";
import { getViewer, summarize } from "@/app/viewer";
import SiteHeader from "@/app/ui/site-header";
import SiteFooter from "@/app/ui/site-footer";
import Link from "@/app/ui/plain-link";
import PrintButton from "@/app/ui/print-button";
import PrintStamp from "@/app/ui/print-stamp";
export const dynamic = "force-dynamic";

const limit = 50;
const visitorLimit = 10;

/** Rapid-recall facts from every chapter of a subject, newest chapters first. */
async function facts(slug: string) {
  const chapters = (await publishedLibrary())
    .filter((article) => subjectSlug(article.subject) === slug)
    .sort((a, b) => String(b.reviewedAt ?? "").localeCompare(String(a.reviewedAt ?? "")));
  if (!chapters.length) return null;
  const items = chapters
    .flatMap((article) =>
      article.pearls
        .map((pearl) => withoutCitations(pearl).trim())
        .filter(Boolean)
        .map((text) => ({ text, slug: article.slug, chapter: article.title })),
    )
    // The same fact can appear in more than one chapter; list it once.
    .filter((item, index, list) => list.findIndex((other) => other.text === item.text) === index)
    .slice(0, limit);
  return { name: chapters[0].subject, items };
}

export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }) {
  const subject = await facts((await params).slug);
  if (!subject) return { title: "Subject not found", robots: { index: false } };
  return {
    title: `High-yield ${subject.name} facts for NEET-PG · ${brandName}`,
    description: `${subject.items.length} last-minute ${subject.name} facts for NEET-PG and INI-CET, from doctor-reviewed chapters.`,
    alternates: { canonical: "/high-yield/" + subjectSlug(subject.name) },
  };
}

export default async function HighYield({ params }: { params: Promise<{ slug: string }> }) {
  const slug = (await params).slug;
  const subject = await facts(slug);
  if (!subject) notFound();
  const full = await getViewer();
  const viewer = summarize(full);
  const visitor = full.kind === "visitor";
  const shown = visitor ? subject.items.slice(0, visitorLimit) : subject.items;
  const hidden = subject.items.length - shown.length;
  return (
    <div className="app">
      <SiteHeader viewer={viewer} />
      <main className="content high-yield-page" id="main">
        <nav className="reader-breadcrumb" aria-label="Breadcrumb">
          <Link href="/">Library</Link> › <a href={"/subject/" + slug}>{subject.name}</a> ›{" "}
          <span>High-yield</span>
        </nav>
        <div className="high-yield-head">
          <h1>
            High-yield {subject.name}: {subject.items.length} facts
          </h1>
          {!visitor && <PrintButton />}
        </div>
        <p className="muted">
          Last-minute revision from our doctor-reviewed chapters. Tap a chapter name to read the
          full explanation.
        </p>
        {subject.items.length === 0 ? (
          <p className="empty">No rapid-recall facts in these chapters yet.</p>
        ) : (
          <ol className="high-yield-list">
            {shown.map((item, index) => (
              <li key={index}>
                <span>{item.text}</span>{" "}
                <a href={"/topic/" + item.slug} className="high-yield-source">
                  {item.chapter}
                </a>
              </li>
            ))}
          </ol>
        )}
        {hidden > 0 && (
          <div className="lock-teaser">
            <div className="lock-teaser-glimpse" aria-hidden="true" inert>
              <ol className="high-yield-list" start={visitorLimit + 1}>
                {subject.items.slice(visitorLimit, visitorLimit + 3).map((item, index) => (
                  <li key={index} className="lock-teaser-text">
                    {item.text}
                  </li>
                ))}
              </ol>
            </div>
            <aside className="lock-notice">
              <Lock size={20} aria-hidden="true" />
              <div>
                <strong>{hidden} more facts with a free account</strong>
                <p>Sign in free to see the whole list and print it as a one-page PDF.</p>
                <a
                  className="primary"
                  href={"/signin?return_to=" + encodeURIComponent("/high-yield/" + slug)}
                >
                  Sign in free — 10 seconds
                </a>
              </div>
            </aside>
          </div>
        )}
      </main>
      <SiteFooter />
      <PrintStamp name={viewer.name} email={viewer.email} />
    </div>
  );
}
