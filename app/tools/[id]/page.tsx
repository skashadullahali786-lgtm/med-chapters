import { notFound } from "next/navigation";
import { brandName } from "@/lib/brand";
import { calculatorById, calculators } from "@/lib/calculators";
import { getViewer, summarize } from "@/app/viewer";
import SiteHeader from "@/app/ui/site-header";
import SiteFooter from "@/app/ui/site-footer";
import Link from "@/app/ui/plain-link";
import CalculatorForm from "@/app/ui/calculator";
export const dynamic = "force-dynamic";

export async function generateMetadata({ params }: { params: Promise<{ id: string }> }) {
  const calculator = calculatorById((await params).id);
  if (!calculator) return { title: "Calculator not found", robots: { index: false } };
  return {
    title: `${calculator.title} calculator · ${brandName}`,
    description: `${calculator.summary} Formula: ${calculator.formula[0]}.`,
    alternates: { canonical: "/tools/" + calculator.id },
  };
}

export default async function Tool({ params }: { params: Promise<{ id: string }> }) {
  const calculator = calculatorById((await params).id);
  if (!calculator) notFound();
  const viewer = summarize(await getViewer());
  const related = calculators.filter(
    (item) => item.group === calculator.group && item.id !== calculator.id,
  );
  return (
    <div className="app">
      <SiteHeader viewer={viewer} current="tools" />
      <main className="content tools-page tool-page" id="main">
        <nav className="reader-breadcrumb" aria-label="Breadcrumb">
          <Link href="/tools">Calculators</Link> › <span>{calculator.group}</span>
        </nav>
        <h1>{calculator.title}</h1>
        <p className="muted">{calculator.summary}</p>
        <CalculatorForm id={calculator.id} />
        {related.length > 0 && (
          <section className="subject-group">
            <h2>More {calculator.group.toLowerCase()} calculators</h2>
            <ul className="tool-related">
              {related.map((item) => (
                <li key={item.id}>
                  <a href={"/tools/" + item.id}>{item.title}</a>
                </li>
              ))}
            </ul>
          </section>
        )}
      </main>
      <SiteFooter />
    </div>
  );
}
