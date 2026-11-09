import Link from "next/link";
import { brandName } from "@/lib/brand";
import { contactEmail } from "@/lib/legal";

export default function SiteFooter() {
  return (
    <footer className="site-footer">
      <nav aria-label="Site">
        <Link href="/contact">Contact</Link>
        <Link href="/premium">Premium</Link>
        <Link href="/privacy">Privacy</Link>
        <Link href="/terms">Terms</Link>
      </nav>
      <p>
        <a href={"mailto:" + contactEmail}>{contactEmail}</a>
      </p>
      <p className="muted">
        © {new Date().getFullYear()} {brandName} · For education, not medical advice · Built by
        Ashad
      </p>
    </footer>
  );
}
