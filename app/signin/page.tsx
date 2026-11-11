import SiteFooter from "@/app/ui/site-footer";
import Link from "@/app/ui/plain-link";
import { env } from "cloudflare:workers";
import { redirect } from "next/navigation";
import { brandName } from "@/lib/brand";
import { safeReturnPath } from "@/lib/reader-session";
import { getViewer, sessionSecret } from "@/app/viewer";
import EmailSignIn from "@/app/ui/email-signin";
import { mailReady } from "@/lib/mail";
export const dynamic = "force-dynamic";
export const metadata = { title: `Sign in · ${brandName}`, robots: { index: false } };

type SearchParams = Record<string, string | string[] | undefined>;
const first = (value: string | string[] | undefined) => (Array.isArray(value) ? value[0] : value);

export default async function SignIn({ searchParams }: { searchParams: Promise<SearchParams> }) {
  const params = await searchParams;
  const returnTo = safeReturnPath(first(params.return_to));
  if ((await getViewer()).kind !== "visitor") redirect(returnTo);
  const google = !!env.GOOGLE_CLIENT_ID && !!env.GOOGLE_CLIENT_SECRET && !!sessionSecret();
  const emailSignIn = !!sessionSecret() && (mailReady() || import.meta.env.DEV);
  const back = encodeURIComponent(returnTo);
  const problem = first(params.signin);
  return (
    <main className="signin-page">
      <section className="signin-card auth-card" aria-labelledby="signin-title">
        <span className="auth-logo" aria-hidden="true">
          <img src="/icon-192.png" width={56} height={56} alt="" />
        </span>
        <h1 id="signin-title">{brandName}</h1>
        <p className="auth-subtitle">Read every chapter free and sync your progress</p>
        {problem && (
          <p className="error-banner" role="alert">
            {problem === "unavailable"
              ? "Sign-in is not available yet. Please try again later."
              : "Sign-in did not complete. Please try again."}
            {first(params.why) && (
              <span className="muted"> (code: {String(first(params.why)).slice(0, 40)})</span>
            )}
          </p>
        )}
        <EmailSignIn
          returnTo={returnTo}
          googleHref={google ? "/auth/google?return_to=" + back : undefined}
          emailEnabled={emailSignIn}
        />
        {import.meta.env.DEV && (
          <div className="signin-dev">
            <p className="muted">Local testing only</p>
            <a className="secondary" href={"/auth/dev?return_to=" + back}>
              Sign in as a test reader
            </a>
            <a className="secondary" href={"/auth/dev?premium=1&return_to=" + back}>
              Sign in as a Premium test reader
            </a>
          </div>
        )}
        {!google && !emailSignIn && !import.meta.env.DEV && !problem && (
          <p className="muted">Reader sign-in is being set up. Please check back soon.</p>
        )}
        <p className="muted signin-fineprint">
          <Link href="/">Library</Link> · <Link href="/premium">Premium</Link> ·{" "}
          <Link href="/privacy">Privacy</Link> · <Link href="/terms">Terms</Link> ·{" "}
          <a href={"/editor?return_to=" + encodeURIComponent("/?view=admin")}>Editor sign-in</a>
        </p>
      </section>
      <SiteFooter />
    </main>
  );
}
