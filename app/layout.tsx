import type { Metadata } from "next";
import "./globals.css";
import { brandName, siteUrl, webAnalyticsToken } from "@/lib/brand";
export const metadata: Metadata = {
  metadataBase: new URL(siteUrl),
  title: `${brandName} · Illustrated medical notes and MCQs for NEET-PG`,
  description:
    "Doctor-reviewed, illustrated medical notes, flowcharts and exam-style MCQs with explanations for NEET-PG, INI-CET and MBBS exams. Start free.",
  icons: {
    icon: [
      { url: "/favicon.ico", sizes: "48x48" },
      { url: "/favicon-32.png", sizes: "32x32", type: "image/png" },
      { url: "/favicon-48.png", sizes: "48x48", type: "image/png" },
      { url: "/icon-192.png", sizes: "192x192", type: "image/png" },
    ],
    apple: "/apple-touch-icon.png",
  },
  manifest: "/manifest.webmanifest",
  alternates: { canonical: "/" },
  openGraph: { siteName: brandName, type: "website", images: ["/med-chapters.png"] },
  twitter: { card: "summary_large_image", images: ["/med-chapters.png"] },
};
export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" suppressHydrationWarning>
      <body>
        {/* Apply the saved light/dark choice before the page paints, on every page. */}
        <script
          dangerouslySetInnerHTML={{
            __html:
              "try{if(localStorage.getItem('pg-theme')==='dark')document.documentElement.dataset.theme='dark'}catch(e){}",
          }}
        />
        {children}
        {/* Cloudflare Web Analytics: cookie-free, production only. */}
        {!import.meta.env.DEV && (
          <script
            type="module"
            defer
            src="https://static.cloudflareinsights.com/beacon.min.js"
            data-cf-beacon={JSON.stringify({ token: webAnalyticsToken })}
          />
        )}
      </body>
    </html>
  );
}
