import { brandName } from "@/lib/brand";
import type { ViewerSummary } from "../viewer";
import AccountMenu from "./account-menu";
import ThemeToggle from "./theme-toggle";
import Link from "./plain-link";
import BottomNav, { type Tab } from "./bottom-nav";

/** Header for standalone pages (mock test), matching the library header. */
export default function SiteHeader({ viewer, current }: { viewer: ViewerSummary; current?: Tab }) {
  return (
    <header className="app-header">
      <Link className="brand" href="/">
        <span className="brand-mark" aria-hidden="true">
          <img src="/icon-192.png" width={56} height={56} alt="" />
        </span>
        {brandName}
      </Link>
      <nav aria-label="Main navigation">
        <Link href="/">Library</Link>
        <Link href="/?view=saved">Saved</Link>
        <Link href="/?view=revision">Revision</Link>
        <a href="/test" aria-current={current === "test" ? "page" : undefined}>
          Mock test
        </a>
        <Link href="/tools" aria-current={current === "tools" ? "page" : undefined}>
          Calculators
        </Link>
      </nav>
      <div className="header-actions">
        <ThemeToggle />
        <AccountMenu viewer={viewer} />
      </div>
      <BottomNav current={current} />
    </header>
  );
}
