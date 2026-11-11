import { Images, Lock } from "lucide-react";
import { brandName } from "@/lib/brand";
import { publishedLibrary } from "@/lib/server-article";
import { gateArticle } from "@/lib/gating";
import { hasPremium } from "@/lib/plans";
import { imageQuiz } from "@/lib/image-quiz";
import { newSeed } from "@/lib/mock-test";
import { getViewer, summarize } from "@/app/viewer";
import SiteHeader from "@/app/ui/site-header";
import SiteFooter from "@/app/ui/site-footer";
import ImageQuiz from "@/app/ui/image-quiz";
export const dynamic = "force-dynamic";
export const metadata = {
  title: `Image quiz · ${brandName}`,
  description: "Spot-diagnosis practice: name the structure or finding in photos from the notes.",
  alternates: { canonical: "/test/images" },
};

/** Spot diagnosis from chapter photos: 10 for Premium, 5 for free accounts. */
export default async function ImageQuizPage() {
  const viewer = await getViewer();
  const summary = summarize(viewer);
  const library = await publishedLibrary();
  const premium = hasPremium(viewer.tier);
  const visible = premium ? library : library.map((article) => gateArticle(article, viewer.tier));
  const questions =
    viewer.kind === "visitor" ? [] : imageQuiz(visible, newSeed(), premium ? 10 : 5);
  return (
    <div className="app">
      <SiteHeader viewer={summary} current="test" />
      <main className="content test-page" id="main">
        <header className="test-intro">
          <p className="eyebrow">
            <Images size={15} aria-hidden="true" /> Spot diagnosis
          </p>
          <h1>Image quiz</h1>
          <p className="muted">
            Photos and figures from the notes. Name what each one shows; the answer appears straight
            away.
          </p>
        </header>
        {viewer.kind === "visitor" ? (
          <aside className="lock-notice">
            <Lock size={20} aria-hidden="true" />
            <div>
              <strong>Sign in free to try the image quiz</strong>
              <p>Free accounts get 5 photos per quiz; Premium gets 10 from every chapter.</p>
              <a className="primary" href="/signin?return_to=%2Ftest%2Fimages">
                Sign in free
              </a>
            </div>
          </aside>
        ) : questions.length ? (
          <ImageQuiz questions={questions} />
        ) : (
          <p className="empty">
            The image quiz opens once at least four chapters have captioned photos.
          </p>
        )}
      </main>
      <SiteFooter />
    </div>
  );
}
