import { brandName } from "@/lib/brand";
import type { ViewerSummary } from "../viewer";
import AccountMenu from "./account-menu";
import Link from "./plain-link";

/** Header for standalone pages (mock test), matching the library header. */
export default function SiteHeader({
  viewer,
  current,
}: {
  viewer: ViewerSummary;
  current?: "test";
}) {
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
      </nav>
      <div className="header-actions">
        <AccountMenu viewer={viewer} />
      </div>
    </header>
  );
}
