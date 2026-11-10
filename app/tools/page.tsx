import { Calculator as CalculatorIcon } from "lucide-react";
import { brandName } from "@/lib/brand";
import { calculators } from "@/lib/calculators";
import { getViewer, summarize } from "@/app/viewer";
import SiteHeader from "@/app/ui/site-header";
import SiteFooter from "@/app/ui/site-footer";
import ToolsIndex from "@/app/ui/tools-index";
export const dynamic = "force-dynamic";
export const metadata = {
  title: `Medical calculators for students · ${brandName}`,
  description: `${calculators.length} free clinical calculators with the formula shown: eGFR, MELD, Child-Pugh, CHA2DS2-VASc, APGAR, GCS, Parkland, maintenance fluids, EDD and more.`,
  alternates: { canonical: "/tools" },
};

export default async function Tools() {
  const viewer = summarize(await getViewer());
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
        <ToolsIndex />
      </main>
      <SiteFooter />
    </div>
  );
}
