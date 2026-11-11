import { Check, Crown, Library, Minus, ShieldCheck } from "lucide-react";
import SiteFooter from "@/app/ui/site-footer";
import SiteHeader from "@/app/ui/site-header";
import Link from "@/app/ui/plain-link";
import { brandName } from "@/lib/brand";
import { premiumPlans } from "@/lib/plans";
import { paymentsEnabled, paymentsTestMode } from "@/lib/payments-config";
import BuyPremium from "@/app/ui/buy-premium";
import { getViewer, summarize } from "@/app/viewer";
import { eq } from "drizzle-orm";
import { getDb } from "@/db";
import { payments } from "@/db/schema";
import { settingsFor } from "@/lib/reader-settings";
import { trialDays } from "@/lib/pricing";

type SearchParams = Record<string, string | string[] | undefined>;

/** Days of free trial this reader can still start (new readers who never had Premium). */
async function trialFor(viewer: Awaited<ReturnType<typeof getViewer>>) {
  const days = trialDays();
  if (!days || viewer.kind !== "reader" || !viewer.id || viewer.premiumUntil) return 0;
  const readerId = viewer.id.replace(/^reader:/, "");
  const [settings, bought] = await Promise.all([
    settingsFor(readerId),
    getDb().select({ id: payments.id }).from(payments).where(eq(payments.readerId, readerId)),
  ]);
  return settings.trialUsedAt || bought.length ? 0 : days;
}
export const dynamic = "force-dynamic";
export const metadata = {
  title: `Premium · ${brandName}`,
  description:
    "Every question and clinical case, timed NEET-PG style mock tests, tests from your mistakes, progress tracking and printable revision sheets. From ₹49.",
};

type Cell = boolean | string;
const comparison: [string, Cell, Cell][] = [
  ["Every chapter in full", true, true],
  ["Practice questions per chapter", "2", "All"],
  ["Clinical cases", "1 per chapter", "All"],
  ["Flashcards, Revision and daily question", true, true],
  ["Mock tests (NEET-PG exam screen)", "5-question sampler", "Up to 50, any subject"],
  ["Tests from your wrong or untried questions", false, true],
  ["Accuracy by subject and weak chapters", false, true],
  ["Quick revision sheets and PDF download", false, true],
  ["Early access to new chapters", false, true],
];

const faq = [
  [
    "Does it renew automatically?",
    "No. You pay once for the period you choose. Nothing is charged again unless you buy again; buying again adds time to your current pass.",
  ],
  [
    "How can I pay?",
    "UPI (Google Pay, PhonePe, Paytm), debit and credit cards, and netbanking, through Razorpay. Premium starts as soon as the payment succeeds.",
  ],
  [
    "Who writes the chapters?",
    "Chapters are prepared from standard textbooks and current guidelines, and every chapter is checked by a doctor before it is published.",
  ],
  ["Can I get a refund?", "refunds"],
  [
    "Can I use it on my phone?",
    "Yes. The site works on any phone or computer, and you can install it like an app from the link at the bottom of any page.",
  ],
] as const;

const mark = (cell: Cell) =>
  cell === true ? (
    <Check size={17} className="yes" aria-label="Included" />
  ) : cell === false ? (
    <Minus size={17} className="no" aria-label="Not included" />
  ) : (
    cell
  );

export default async function Premium({ searchParams }: { searchParams: Promise<SearchParams> }) {
  const viewer = await getViewer();
  const rawCode = (await searchParams).code;
  const initialCode = (Array.isArray(rawCode) ? rawCode[0] : (rawCode ?? "")).slice(0, 24);
  const trial = await trialFor(viewer);
  const active = viewer.tier === "premium";
  const yearly = premiumPlans.find((plan) => plan.months === 12)!;
  return (
    <div className="app">
      <SiteHeader viewer={summarize(viewer)} />
      <main className="content premium-page" id="main">
        <header className="premium-hero">
          <p className="eyebrow">
            <Crown size={15} aria-hidden="true" /> {brandName} Premium
          </p>
          <h1>Practise every question. Find your weak topics. Walk in ready.</h1>
          <p className="muted">
            From ₹{Math.round(yearly.price / 12)}/month on the yearly plan. One-time payment, no
            auto-renewal.
          </p>
          {active && viewer.premiumUntil && (
            <p className="premium-active">
              <Check size={16} aria-hidden="true" /> Premium is active until{" "}
              {new Date(viewer.premiumUntil).toLocaleDateString("en-IN", {
                timeZone: "Asia/Kolkata",
                day: "numeric",
                month: "short",
                year: "numeric",
              })}
              .
            </p>
          )}
        </header>

        <BuyPremium
          enabled={paymentsEnabled()}
          signedIn={viewer.kind === "reader"}
          testMode={paymentsTestMode()}
          active={active}
          initialCode={initialCode}
          trialDays={trial}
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

        <ul className="trust-strip premium-trust">
          <li>
            <ShieldCheck size={15} aria-hidden="true" /> Reviewed by doctors
          </li>
          <li>
            <Library size={15} aria-hidden="true" /> Referenced to standard textbooks
          </li>
          <li>
            <Check size={15} aria-hidden="true" /> Secure payment by Razorpay
          </li>
        </ul>

        <section aria-labelledby="compare-title">
          <h2 id="compare-title">Free vs Premium</h2>
          <table className="compare-table">
            <thead>
              <tr>
                <th scope="col">Feature</th>
                <th scope="col">Free account</th>
                <th scope="col" className="premium-col">
                  <Crown size={14} aria-hidden="true" /> Premium
                </th>
              </tr>
            </thead>
            <tbody>
              {comparison.map(([feature, free, premium]) => (
                <tr key={feature}>
                  <th scope="row">{feature}</th>
                  <td>{mark(free)}</td>
                  <td className="premium-col">{mark(premium)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </section>

        <section className="premium-faq" aria-labelledby="faq-title">
          <h2 id="faq-title">Questions</h2>
          {faq.map(([question, answer]) => (
            <details key={question}>
              <summary>{question}</summary>
              <p>
                {answer === "refunds" ? (
                  <>
                    Please read our <Link href="/refunds">refunds and cancellation policy</Link>; if
                    something went wrong with a payment, write to us from the{" "}
                    <Link href="/contact">contact page</Link>.
                  </>
                ) : (
                  answer
                )}
              </p>
            </details>
          ))}
        </section>
      </main>
      <SiteFooter />
    </div>
  );
}
