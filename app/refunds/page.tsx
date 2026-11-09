import SiteFooter from "@/app/ui/site-footer";
import Link from "@/app/ui/plain-link";
import { brandName } from "@/lib/brand";
import { legalUpdated } from "@/lib/legal";
export const metadata = { title: `Refunds and cancellation · ${brandName}` };

export default function Refunds() {
  return (
    <main className="signin-page">
      <Link className="brand" href="/">
        <span className="brand-mark" aria-hidden="true">
          <img src="/icon-192.png" width={56} height={56} alt="" />
        </span>
        {brandName}
      </Link>
      <article className="signin-card legal-page">
        <h1>Refunds and cancellation</h1>
        <p className="muted">Last updated {legalUpdated}</p>
        <h2>What you buy</h2>
        <p>
          {brandName} Premium is a one-time pass for 1, 6 or 12 months of access to Premium features
          on this website. It does not renew automatically, so there is nothing to cancel.
        </p>
        <h2>Delivery</h2>
        <p>
          Premium is a digital service. It activates on your account as soon as the payment is
          confirmed, usually within a minute. Nothing is shipped.
        </p>
        <h2>Refunds</h2>
        <ul>
          <li>
            If you were charged but Premium did not activate, or you were charged twice, we refund
            the extra or failed payment in full.
          </li>
          <li>
            Otherwise, you can ask for a full refund within 7 days of purchase. Write to us from the
            Contact page with the email you signed in with.
          </li>
          <li>Approved refunds go back to the original payment method within 5–7 working days.</li>
        </ul>
        <p>
          <Link href="/contact">Contact us</Link> for any payment question.
        </p>
      </article>
      <SiteFooter />
    </main>
  );
}
