import { notFound } from "next/navigation";
import { ArrowRight, Sparkles, Timer } from "lucide-react";
import { brandName, siteUrl } from "@/lib/brand";
import { publishedLibrary } from "@/lib/server-article";
import { subjectSlug } from "@/lib/subjects";
import { getViewer, summarize } from "@/app/viewer";
import SiteHeader from "@/app/ui/site-header";
import SiteFooter from "@/app/ui/site-footer";
import Link from "@/app/ui/plain-link";
export const dynamic = "force-dynamic";

async function subjectChapters(slug: string) {
  const chapters = (await publishedLibrary()).filter(
    (article) => subjectSlug(article.subject) === slug,
  );
  return chapters.length ? { name: chapters[0].subject, chapters } : null;
}

export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }) {
  const subject = await subjectChapters((await params).slug);
  if (!subject) return { title: "Subject not found", robots: { index: false } };
  return {
    title: `${subject.name} notes and MCQs for NEET-PG · ${brandName}`,
    description: `Doctor-reviewed ${subject.name} chapters for NEET-PG and INI-CET: ${subject.chapters
      .slice(0, 6)
      .map((article) => article.title)
      .join(", ")}. Illustrated notes, flowcharts and practice questions.`,
    alternates: { canonical: "/subject/" + subjectSlug(subject.name) },
  };
}

export default async function SubjectPage({ params }: { params: Promise<{ slug: string }> }) {
  const subject = await subjectChapters((await params).slug);
  if (!subject) notFound();
  const viewer = summarize(await getViewer());
  const slug = subjectSlug(subject.name);
  const groups = new Map<string, typeof subject.chapters>();
  for (const article of subject.chapters) {
    const key = article.system || "Topics";
    groups.set(key, [...(groups.get(key) ?? []), article]);
  }
  const questions = subject.chapters.reduce((sum, article) => sum + article.mcqs.length, 0);
  const structured = {
    "@context": "https://schema.org",
    "@type": "CollectionPage",
    name: `${subject.name} notes for NEET-PG`,
    url: `${siteUrl}/subject/${slug}`,
    hasPart: subject.chapters.map((article) => ({
      "@type": "MedicalWebPage",
      name: article.title,
      url: `${siteUrl}/topic/${article.slug}`,
    })),
  };
  return (
    <div className="app">
      <SiteHeader viewer={viewer} />
      <main className="content subject-page" id="main">
        <nav className="reader-breadcrumb" aria-label="Breadcrumb">
          <Link href="/">Library</Link> › <span>{subject.name}</span>
        </nav>
        <h1>{subject.name} notes for NEET-PG and INI-CET</h1>
        <p className="subject-lede">
          {subject.chapters.length} doctor-reviewed{" "}
          {subject.chapters.length === 1 ? "chapter" : "chapters"} with illustrated notes,
          flowcharts and {questions} exam-style questions with explanations.
        </p>
        <div className="subject-actions">
          <a className="secondary" href={"/high-yield/" + slug}>
            <Sparkles size={15} aria-hidden="true" /> High-yield facts
          </a>
          <a className="secondary" href={"/test?subject=" + encodeURIComponent(subject.name)}>
            <Timer size={15} aria-hidden="true" /> {subject.name} mock test
          </a>
        </div>
        {[...groups].map(([group, chapters]) => (
          <section key={group} className="subject-group">
            <h2>{group}</h2>
            <div className="home-cards">
              {chapters.map((article) => (
                <a className="home-card" key={article.slug} href={"/topic/" + article.slug}>
                  <strong>{article.title}</strong>
                  <span className="home-card-summary">{article.summary}</span>
                  <span className="home-card-meta">
                    {article.mcqs.length} questions <ArrowRight size={14} aria-hidden="true" />
                  </span>
                </a>
              ))}
            </div>
          </section>
        ))}
      </main>
      <SiteFooter />
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(structured).replace(/</g, "\\u003c") }}
      />
    </div>
  );
}
