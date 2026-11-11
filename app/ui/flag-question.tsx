"use client";

import { useState } from "react";
import { Flag } from "lucide-react";

/** "Review later" flag for one question; flagged questions make their own test. */
export default function FlagQuestion({
  slug,
  index,
  initial = false,
}: {
  slug: string;
  index: number;
  initial?: boolean;
}) {
  const [flagged, setFlagged] = useState(initial);
  const [busy, setBusy] = useState(false);
  return (
    <button
      type="button"
      className={"flag-question" + (flagged ? " on" : "")}
      aria-pressed={flagged}
      disabled={busy}
      title={flagged ? "Remove from Review later" : "Flag to review later"}
      onClick={async () => {
        setBusy(true);
        const next = !flagged;
        const response = await fetch("/api/flags", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ slug, index, flag: next }),
        }).catch(() => null);
        if (response?.ok) setFlagged(next);
        setBusy(false);
      }}
    >
      <Flag size={14} fill={flagged ? "currentColor" : "none"} aria-hidden="true" />
      {flagged ? "Flagged" : "Review later"}
    </button>
  );
}
