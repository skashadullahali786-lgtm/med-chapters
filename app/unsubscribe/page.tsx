import { brandName } from "@/lib/brand";
import SiteFooter from "@/app/ui/site-footer";
import Link from "@/app/ui/plain-link";
import UnsubscribeButton from "@/app/ui/unsubscribe-button";
import { emailKinds, type EmailKind } from "@/lib/reader-settings";
export const dynamic = "force-dynamic";
export const metadata = { title: `Email settings · ${brandName}`, robots: { index: false } };

type SearchParams = Record<string, string | string[] | undefined>;
const first = (value: string | string[] | undefined) => (Array.isArray(value) ? value[0] : value);

/** Landing page for the "Stop these emails" link. Nothing changes until the button is pressed. */
export default async function Unsubscribe({
  searchParams,
}: {
  searchParams: Promise<SearchParams>;
}) {
  const params = await searchParams;
  const kind = first(params.k) ?? "";
  const label = emailKinds[kind as EmailKind];
  const query = new URLSearchParams({
    r: first(params.r) ?? "",
    k: kind,
    t: first(params.t) ?? "",
  }).toString();
  return (
    <main className="signin-page">
      <section className="signin-card auth-card">
        <h1>Email settings</h1>
        {label ? (
          <>
            <p className="auth-subtitle">Stop the “{label.toLowerCase()}” emails?</p>
            <UnsubscribeButton query={query} />
          </>
        ) : (
          <p className="auth-subtitle">This link is not valid.</p>
        )}
        <p className="muted signin-fineprint">
          You can turn each email on or off any time on your{" "}
          <Link href="/progress#email-settings">Progress</Link> page.
        </p>
      </section>
      <SiteFooter />
    </main>
  );
}
