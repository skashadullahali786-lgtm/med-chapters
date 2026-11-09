import SiteFooter from "@/app/ui/site-footer";
import Link from "@/app/ui/plain-link";
import { brandName } from "@/lib/brand";
import { contactEmail, legalUpdated } from "@/lib/legal";
export const metadata = { title: `Terms of use · ${brandName}` };

export default function Terms() {
  return (
    <main className="signin-page">
      <Link className="brand" href="/">
        <span className="brand-mark" aria-hidden="true">
          <img src="/med-chapters.png" width={56} height={56} alt="" />
        </span>
        {brandName}
      </Link>
      <article className="signin-card legal-page">
        <h1>Terms of use</h1>
        <p className="muted">Last updated {legalUpdated}</p>
        <h2>Educational use only</h2>
        <p>
          {brandName} provides medical study notes and practice questions for education and exam
          preparation. It is not medical advice and must not be used to diagnose or treat patients.
          Always follow current guidelines, your institution&apos;s protocols and a qualified
          clinician&apos;s judgement.
        </p>
        <h2>Accuracy</h2>
        <p>
          Notes are reviewed, but medicine changes and errors can occur. Check doses, criteria and
          protocols against primary sources before relying on them.
        </p>
        <h2>Your account</h2>
        <p>
          Keep your account to yourself. We may suspend accounts that misuse the site, for example
          by copying or redistributing content in bulk.
        </p>
        <h2>Content</h2>
        <p>
          The notes, diagrams and questions are {brandName}&apos;s own work unless credited. You may
          use them for personal study. Do not republish, sell or share them without permission.
          Credited images remain under their own licences.
        </p>
        <h2>Contact</h2>
        <p>
          Questions or corrections: <a href={"mailto:" + contactEmail}>{contactEmail}</a>.
        </p>
        <p className="muted signin-fineprint">
          <Link href="/privacy">Privacy policy</Link> · <Link href="/">Back to the library</Link>
        </p>
      </article>
      <SiteFooter />
    </main>
  );
}
