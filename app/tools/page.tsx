import { Calculator as CalculatorIcon } from "lucide-react";
import { brandName } from "@/lib/brand";
import { calculators } from "@/lib/calculators";
import { getViewer, summarize } from "@/app/viewer";
import SiteHeader from "@/app/ui/site-header";
import SiteFooter from "@/app/ui/site-footer";
export const dynamic = "force-dynamic";
export const metadata = {
  title: `Medical calculators for students · ${brandName}`,
  description:
    "Free clinical calculators with the formula shown: maintenance fluids, APGAR, GCS, Parkland, anion gap, corrected calcium, EDD and more.",
  alternates: { canonical: "/tools" },
};

export default async function Tools() {
  const viewer = summarize(await getViewer());
  const groups = [...new Set(calculators.map((item) => item.group))];
  return (
    <div className="app">
      <SiteHeader viewer={viewer} current="tools" />
      <main className="content tools-page" id="main">
        <p className="eyebrow">
          <CalculatorIcon size={15} aria-hidden="true" /> Free tools
        </p>
        <h1>Medical calculators</h1>
        <p className="muted">
          Standard formulas with the working shown, so you learn the formula as you use it. For
          learning, not for patient care.
        </p>
        {groups.map((group) => (
          <section key={group} className="subject-group">
            <h2>{group}</h2>
            <div className="home-cards">
              {calculators
                .filter((item) => item.group === group)
                .map((item) => (
                  <a className="home-card" key={item.id} href={"/tools/" + item.id}>
                    <strong>{item.title}</strong>
                    <span className="home-card-summary">{item.summary}</span>
                  </a>
                ))}
            </div>
          </section>
        ))}
      </main>
      <SiteFooter />
    </div>
  );
}
