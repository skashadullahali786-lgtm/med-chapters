import type { Metadata } from "next";
import "./globals.css";
import { brandName, brandTagline } from "@/lib/brand";
export const metadata: Metadata = {
  title: brandName,
  description:
    brandTagline + " An illustrated medical library with notes, diagrams, and practice questions.",
  icons: { icon: "/favicon.svg" },
  robots: { index: false, follow: false },
};
export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}
