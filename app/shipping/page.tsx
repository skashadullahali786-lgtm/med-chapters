import SiteFooter from "@/app/ui/site-footer";
import Link from "@/app/ui/plain-link";
import { brandName } from "@/lib/brand";
import { legalUpdated } from "@/lib/legal";
export const metadata = { title: `Delivery policy · ${brandName}` };

export default function Shipping() {
  return (
    <main className="signin-page">
      <Link className="brand" href="/">
        <span className="brand-mark" aria-hidden="true">
          <img src="/icon-192.png" width={56} height={56} alt="" />
        </span>
        {brandName}
      </Link>
      <article className="signin-card legal-page">
        <h1>Shipping and delivery policy</h1>
        <p className="muted">Last updated {legalUpdated}</p>
        <p>
          {brandName} sells only digital access. Nothing is shipped and there are no delivery
          charges.
        </p>
        <ul>
          <li>
            <strong>What you receive:</strong> Premium access on your {brandName} account for the
            period you bought (1, 6 or 12 months).
          </li>
          <li>
            <strong>When:</strong> immediately after the payment is confirmed, usually within a
            minute. You can see the end date on the Premium page.
          </li>
          <li>
            <strong>Where:</strong> on medchapters.in, signed in with the same Google account you
            used to buy.
          </li>
          <li>
            If Premium does not appear within an hour of a successful payment,{" "}
            <Link href="/contact">contact us</Link> and we will activate it or refund you (see{" "}
            <Link href="/refunds">refunds</Link>).
          </li>
        </ul>
      </article>
      <SiteFooter />
    </main>
  );
}
