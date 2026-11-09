import SiteFooter from "@/app/ui/site-footer";
import Link from "@/app/ui/plain-link";
import { env } from "cloudflare:workers";
import { redirect } from "next/navigation";
import { brandName } from "@/lib/brand";
import { safeReturnPath } from "@/lib/reader-session";
import { premiumFeatures } from "@/lib/plans";
import { getViewer, sessionSecret } from "@/app/viewer";
export const dynamic = "force-dynamic";
export const metadata = { title: `Sign in · ${brandName}`, robots: { index: false } };

type SearchParams = Record<string, string | string[] | undefined>;
const first = (value: string | string[] | undefined) => (Array.isArray(value) ? value[0] : value);

export default async function SignIn({ searchParams }: { searchParams: Promise<SearchParams> }) {
  const params = await searchParams;
  const returnTo = safeReturnPath(first(params.return_to));
  if ((await getViewer()).kind !== "visitor") redirect(returnTo);
  const google = !!env.GOOGLE_CLIENT_ID && !!env.GOOGLE_CLIENT_SECRET && !!sessionSecret();
  const back = encodeURIComponent(returnTo);
  const problem = first(params.signin);
  return (
    <main className="signin-page">
      <Link className="brand" href="/">
        <span className="brand-mark" aria-hidden="true">
          <img src="/med-chapters.png" width={56} height={56} alt="" />
        </span>
        {brandName}
      </Link>
      <section className="signin-card" aria-labelledby="signin-title">
        <h1 id="signin-title">Read every chapter free</h1>
        <p className="muted">
          A free account unlocks the full notes, two practice questions and one clinical case per
          chapter, and saves your progress.
        </p>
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
        {google && (
          <a className="primary signin-google" href={"/auth/google?return_to=" + back}>
            <svg width="18" height="18" viewBox="0 0 48 48" aria-hidden="true">
              <path
                fill="#FFC107"
                d="M43.6 20.5H42V20H24v8h11.3C33.7 32.7 29.2 36 24 36c-6.6 0-12-5.4-12-12s5.4-12 12-12c3 0 5.8 1.1 7.9 3l5.7-5.7C34 6.1 29.3 4 24 4 12.9 4 4 12.9 4 24s8.9 20 20 20 20-8.9 20-20c0-1.3-.1-2.3-.4-3.5z"
              />
              <path
                fill="#FF3D00"
                d="m6.3 14.7 6.6 4.8C14.7 15.1 19 12 24 12c3 0 5.8 1.1 7.9 3l5.7-5.7C34 6.1 29.3 4 24 4 16.3 4 9.7 8.3 6.3 14.7z"
              />
              <path
                fill="#4CAF50"
                d="M24 44c5.2 0 9.9-2 13.4-5.2l-6.2-5.2C29.2 35.1 26.7 36 24 36c-5.2 0-9.6-3.3-11.3-7.9l-6.5 5C9.5 39.6 16.2 44 24 44z"
              />
              <path
                fill="#1976D2"
                d="M43.6 20.5H42V20H24v8h11.3c-.8 2.2-2.2 4.2-4.1 5.6l6.2 5.2C37 39.2 44 34 44 24c0-1.3-.1-2.3-.4-3.5z"
              />
            </svg>
            Continue with Google
          </a>
        )}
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
        {!google && !import.meta.env.DEV && !problem && (
          <p className="muted">Reader sign-in is being set up. Please check back soon.</p>
        )}
        <div className="signin-premium">
          <h2>Premium adds</h2>
          <ul>
            {premiumFeatures.map((feature) => (
              <li key={feature}>{feature}</li>
            ))}
          </ul>
          <a className="text-button" href="/premium">
            See Premium plans
          </a>
        </div>
        <p className="muted signin-fineprint">
          We store only your name, email and study progress (<Link href="/privacy">privacy</Link> ·{" "}
          <Link href="/terms">terms</Link>). <Link href="/">Back to the library</Link> ·{" "}
          <a href={"/editor?return_to=" + encodeURIComponent("/?view=admin")}>Editor sign-in</a>
        </p>
      </section>
      <SiteFooter />
    </main>
  );
}
