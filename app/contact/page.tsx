import Link from "@/app/ui/plain-link";
import { brandName } from "@/lib/brand";
import SiteFooter from "@/app/ui/site-footer";
import ContactActions from "@/app/ui/contact-actions";
export const metadata = {
  title: `Contact · ${brandName}`,
  description: `Contact ${brandName} for corrections, account help and feedback.`,
};

export default function Contact() {
  return (
    <main className="signin-page">
      <Link className="brand" href="/">
        <span className="brand-mark" aria-hidden="true">
          <img src="/med-chapters.png" width={56} height={56} alt="" />
        </span>
        {brandName}
      </Link>
      <article className="signin-card legal-page">
        <h1>Contact</h1>
        <p>Write to us for any of these, and we will reply by email:</p>
        <ul>
          <li>
            <strong>Corrections:</strong> an error in a chapter or question. Please include the
            chapter name and, if you can, a source.
          </li>
          <li>
            <strong>Account help:</strong> sign-in problems, or a request to see or delete your
            data.
          </li>
          <li>
            <strong>Premium and payments</strong> questions.
          </li>
          <li>
            <strong>Feedback</strong> and topic requests.
          </li>
        </ul>
        <ContactActions />
        <p className="muted">
          Please do not send patient details or other confidential information.
        </p>
      </article>
      <SiteFooter />
    </main>
  );
}
