import SiteFooter from "@/app/ui/site-footer";
import Link from "@/app/ui/plain-link";
import { brandName } from "@/lib/brand";
import { contactEmail, legalUpdated } from "@/lib/legal";
export const metadata = { title: `Privacy policy · ${brandName}` };

export default function Privacy() {
  return (
    <main className="signin-page">
      <Link className="brand" href="/">
        <span className="brand-mark" aria-hidden="true">
          <img src="/icon-192.png" width={56} height={56} alt="" />
        </span>
        {brandName}
      </Link>
      <article className="signin-card legal-page">
        <h1>Privacy policy</h1>
        <p className="muted">Last updated {legalUpdated}</p>
        <h2>What we collect</h2>
        <ul>
          <li>
            <strong>Account details</strong> when you sign in with Google: your name and email
            address. We do not receive your Google password.
          </li>
          <li>
            <strong>Study data</strong> you create: saved topics, completed chapters, practice
            answers, scores, mistakes and flashcards.
          </li>
          <li>
            <strong>A sign-in cookie</strong> that keeps you signed in for up to 30 days, and basic
            reading preferences stored in your own browser (for example dark mode).
          </li>
        </ul>
        <h2>How we use it</h2>
        <p>
          Only to run {brandName}: to sign you in, show the chapters your plan includes, save your
          progress and revision, and contact you about your account if needed. We do not sell your
          data, show third-party advertising based on it, or share it except with the services that
          host the site.
        </p>
        <h2>Where it is stored</h2>
        <p>
          The site and its database run on Cloudflare. Sign-in uses Google. Both process data only
          to provide those services. We count page visits with Cloudflare Web Analytics, which uses
          no cookies and does not identify or track individual visitors.
        </p>
        <h2>Your choices</h2>
        <p>
          You can sign out at any time. To see, correct or delete your account and study data, email{" "}
          <a href={"mailto:" + contactEmail}>{contactEmail}</a>; we will act on the request within
          30 days.
        </p>
        <h2>Payments</h2>
        <p>
          Premium payments are processed by Razorpay. We receive only the order and payment IDs,
          amount and status; card, UPI and bank details stay with Razorpay and are never stored by{" "}
          {brandName}.
        </p>
        <h2>Changes</h2>
        <p>We will update this page and its date if anything here changes.</p>
        <p className="muted signin-fineprint">
          <Link href="/terms">Terms of use</Link> · <Link href="/">Back to the library</Link>
        </p>
      </article>
      <SiteFooter />
    </main>
  );
}
