import SiteFooter from "@/app/ui/site-footer";
import Link from "@/app/ui/plain-link";
import { brandName, brandTagline, siteUrl } from "@/lib/brand";
import { authors, authorNames, nameLine } from "@/lib/author";
export const metadata = {
  title: `About · ${brandName}`,
  description: `${brandName} is written and medically reviewed by ${authorNames()}.`,
  alternates: { canonical: "/about" },
};

export default function About() {
  const structured = {
    "@context": "https://schema.org",
    "@type": "AboutPage",
    name: `About ${brandName}`,
    url: siteUrl + "/about",
    mainEntity: authors.map((person) => ({
      "@type": "Person",
      name: person.name,
      ...(person.credentials ? { honorificSuffix: person.credentials } : {}),
      ...(person.role ? { jobTitle: person.role } : {}),
    })),
  };
  return (
    <main className="signin-page">
      <Link className="brand" href="/">
        <span className="brand-mark" aria-hidden="true">
          <img src="/icon-192.png" width={56} height={56} alt="" />
        </span>
        {brandName}
      </Link>
      <article className="signin-card legal-page">
        <h1>About {brandName}</h1>
        <p className="muted">{brandTagline}</p>
        <h2>Who writes the notes</h2>
        <p>
          {brandName} is written and medically reviewed by{" "}
          {authors.map((person, index) => (
            <span key={person.name}>
              {index > 0 && (index === authors.length - 1 ? " and " : ", ")}
              <strong>{nameLine(person)}</strong>
              {person.role ? `, ${person.role}` : ""}
            </span>
          ))}
          . Every published chapter is checked by a doctor before it goes live.
        </p>
        <h2>Why it exists</h2>
        <p>
          Exam preparation often means jumping between thick textbooks, scattered guidelines and
          long videos. {brandName} turns each topic into one structured, high-yield chapter: a clear
          sequence, tables and flowcharts you can scan quickly, clinical correlations, and practice
          questions with explanations, so you can learn a topic once and revise it fast.
        </p>
        <h2>How chapters are made and checked</h2>
        <ul>
          <li>
            Each chapter follows a set teaching sequence for its topic type (for example disease,
            syndrome or clinical approach).
          </li>
          <li>
            Facts are referenced to standard textbooks and current guidelines (for example AAP, NICE
            or IAP), cited by number in the text.
          </li>
          <li>
            Doses, thresholds and management steps are checked section by section against those
            sources before publishing.
          </li>
          <li>
            Each chapter shows when it was last reviewed. Chapters are updated as guidance changes.
          </li>
          <li>
            AI tools may help draft and format chapters; a doctor reviews and is responsible for
            what is published.
          </li>
        </ul>
        <h2>Important</h2>
        <p>
          {brandName} is for education and exam preparation, not medical advice. Always follow
          current guidelines, your institution&apos;s protocols and senior clinical judgement.
        </p>
        <p>
          Found an error? Please tell us on the <Link href="/contact">Contact</Link> page.
        </p>
      </article>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(structured).replace(/</g, "\\u003c") }}
      />
      <SiteFooter />
    </main>
  );
}
