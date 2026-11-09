import SiteFooter from "@/app/ui/site-footer";
import Link from "@/app/ui/plain-link";
import { Check, Crown } from "lucide-react";
import { brandName } from "@/lib/brand";
import { premiumFeatures, premiumPlans } from "@/lib/plans";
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
          <img src="/med-chapters.png" width={56} height={56} alt="" />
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
        <div className="plan-grid">
          {premiumPlans.map((plan) => (
            <div key={plan.id} className={"plan" + ("best" in plan && plan.best ? " best" : "")}>
              {"best" in plan && plan.best && <span className="plan-tag">Best value</span>}
              <h2>{plan.label}</h2>
              <p className="plan-price">₹{plan.price}</p>
              <p className="muted">
                {plan.months === 1
                  ? "per month"
                  : `≈ ₹${Math.round(plan.price / plan.months)}/month`}
              </p>
            </div>
          ))}
        </div>
        <p className="muted">
          Payments open soon (UPI, cards and netbanking).{" "}
          {viewer.kind === "visitor" ? (
            <a href="/signin?return_to=/premium">Create a free account</a>
          ) : (
            "Your free account is ready."
          )}
        </p>
        <p className="muted signin-fineprint">
          <Link href="/">Back to the library</Link>
        </p>
      </section>
      <SiteFooter />
    </main>
  );
}
