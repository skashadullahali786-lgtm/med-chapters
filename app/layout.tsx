import type { Metadata } from "next";
import "./globals.css";
import { brandName, brandTagline, siteUrl, webAnalyticsToken } from "@/lib/brand";
export const metadata: Metadata = {
  metadataBase: new URL(siteUrl),
  title: brandName,
  description:
    brandTagline + " An illustrated medical library with notes, diagrams, and practice questions.",
  icons: {
    icon: [
      { url: "/favicon-32.png", sizes: "32x32", type: "image/png" },
      { url: "/favicon-48.png", sizes: "48x48", type: "image/png" },
      { url: "/icon-192.png", sizes: "192x192", type: "image/png" },
    ],
    apple: "/apple-touch-icon.png",
  },
  manifest: "/manifest.webmanifest",
  alternates: { canonical: "/" },
  openGraph: { siteName: brandName, type: "website", images: ["/med-chapters.png"] },
};
export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body>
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
