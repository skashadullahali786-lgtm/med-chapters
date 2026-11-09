import SiteFooter from "@/app/ui/site-footer";
import Link from "@/app/ui/plain-link";
import { Check, Crown } from "lucide-react";
import { brandName } from "@/lib/brand";
import { premiumFeatures } from "@/lib/plans";
import { paymentsEnabled, paymentsTestMode } from "@/lib/payments-config";
import BuyPremium from "@/app/ui/buy-premium";
import { getViewer } from "@/app/viewer";
export const dynamic = "force-dynamic";
export const metadata = { title: `Premium · ${brandName}` };

export default async function Premium() {
  const viewer = await getViewer();
  const active = viewer.tier === "premium";
  return (
    <main className="signin-page">
      <Link className="brand" href="/">
        <span className="brand-mark" aria-hidden="true">
          <img src="/icon-192.png" width={56} height={56} alt="" />
        </span>
        {brandName}
      </Link>
      <section className="signin-card premium-card" aria-labelledby="premium-title">
        <h1 id="premium-title">
          <Crown size={22} aria-hidden="true" /> {brandName} Premium
        </h1>
        {active && viewer.premiumUntil && (
          <p className="lock-notice premium">
            Premium is active until{" "}
            {new Date(viewer.premiumUntil).toLocaleDateString("en-IN", {
              timeZone: "Asia/Kolkata",
              day: "numeric",
              month: "short",
              year: "numeric",
            })}
            .
          </p>
        )}
        <ul className="premium-features">
          {premiumFeatures.map((feature) => (
            <li key={feature}>
              <Check size={16} aria-hidden="true" /> {feature}
            </li>
          ))}
        </ul>
        <BuyPremium
          enabled={paymentsEnabled()}
          signedIn={viewer.kind === "reader"}
          testMode={paymentsTestMode()}
          active={active}
        />
        {!paymentsEnabled() && (
          <p className="muted">
            Payments open soon (UPI, cards and netbanking).{" "}
            {viewer.kind === "visitor" ? (
              <a href="/signin?return_to=/premium">Create a free account</a>
            ) : (
              "Your free account is ready."
            )}
          </p>
        )}
        <p className="muted">
          See <Link href="/refunds">refunds and cancellation</Link>.
        </p>
        <p className="muted signin-fineprint">
          <Link href="/">Back to the library</Link>
        </p>
      </section>
      <SiteFooter />
    </main>
  );
}
