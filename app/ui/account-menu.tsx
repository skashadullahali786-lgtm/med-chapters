"use client";

import { useRouter } from "next/navigation";
import { Crown, LogOut, UserRound } from "lucide-react";
import type { ViewerSummary } from "../viewer";
import Link from "./plain-link";

/** Header account control: sign in for visitors, plan and sign out for readers. */
export default function AccountMenu({ viewer }: { viewer: ViewerSummary }) {
  const router = useRouter();
  if (viewer.kind === "editor") return null;
  if (viewer.kind === "visitor")
    return (
      <a
        className="primary account-signin"
        href="/signin"
        onClick={(event) => {
          // Come back to the same page after signing in.
          event.preventDefault();
          router.push(
            "/signin?return_to=" + encodeURIComponent(location.pathname + location.search),
          );
        }}
      >
        Sign in free
      </a>
    );
  const premium = viewer.tier === "premium";
  return (
    <details className="account-menu">
      <summary aria-label="Account">
        <UserRound size={17} aria-hidden="true" />
        <span className="account-name">{viewer.name}</span>
        {premium && (
          <span className="premium-badge">
            <Crown size={12} aria-hidden="true" /> Premium
          </span>
        )}
      </summary>
      <div className="account-panel">
        <p>
          <strong>{viewer.name}</strong>
          <br />
          <span className="muted">{viewer.email}</span>
        </p>
        <p className="muted">
          {premium && viewer.premiumUntil
            ? "Premium until " +
              new Date(viewer.premiumUntil).toLocaleDateString("en-IN", {
                timeZone: "Asia/Kolkata",
                day: "numeric",
                month: "short",
                year: "numeric",
              })
            : "Free plan"}
        </p>
        <a className="secondary" href="/account">
          Profile &amp; settings
        </a>
        <a className="secondary" href="/progress">
          Your progress
        </a>
        <Link className="secondary" href="/?view=saved">
          Saved chapters
        </Link>
        <a className="secondary" href="/notes">
          My notes
        </a>
        {!premium && (
          <a className="primary" href="/premium">
            <Crown size={15} aria-hidden="true" /> Go Premium
          </a>
        )}
        <form method="post" action="/auth/signout">
          <button className="secondary" type="submit">
            <LogOut size={15} aria-hidden="true" /> Sign out
          </button>
        </form>
      </div>
    </details>
  );
}
