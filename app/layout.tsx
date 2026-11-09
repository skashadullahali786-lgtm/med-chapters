import type { Metadata } from "next";
import "./globals.css";
import { brandName, brandTagline, siteUrl } from "@/lib/brand";
export const metadata: Metadata = {
  metadataBase: new URL(siteUrl),
  title: brandName,
  description:
    brandTagline + " An illustrated medical library with notes, diagrams, and practice questions.",
  icons: { icon: "/favicon.svg" },
  alternates: { canonical: "/" },
  openGraph: { siteName: brandName, type: "website", images: ["/med-chapters.png"] },
};
export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}
