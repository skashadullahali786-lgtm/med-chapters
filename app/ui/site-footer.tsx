import Link from "@/app/ui/plain-link";
import { brandName } from "@/lib/brand";
import InstallApp from "./install-app";

export default function SiteFooter() {
  return (
    <footer className="site-footer">
      <InstallApp />
      <nav aria-label="Site">
        <Link href="/tools">Calculators</Link>
        <Link href="/about">About</Link>
        <Link href="/contact">Contact</Link>
        <Link href="/premium">Premium</Link>
        <Link href="/privacy">Privacy</Link>
        <Link href="/terms">Terms</Link>
        <Link href="/refunds">Refunds</Link>
        <Link href="/shipping">Delivery</Link>
      </nav>
      <p className="muted">
        © {new Date().getFullYear()} {brandName} · For education, not medical advice
      </p>
    </footer>
  );
}
