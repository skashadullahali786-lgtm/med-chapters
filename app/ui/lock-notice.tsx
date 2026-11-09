import { Crown, Lock } from "lucide-react";
import type { ChapterLock } from "@/lib/gating";

const plural = (count: number, word: string) => `${count} ${word}${count === 1 ? "" : "s"}`;

/** Explains what the reader's plan hides and how to unlock it. Content itself is never sent. */
export default function LockNotice({
  lock,
  part,
  slug,
}: {
  lock?: ChapterLock;
  part: "notes" | "practice";
  slug: string;
}) {
  if (!lock) return null;
  const hidden =
    part === "notes"
      ? lock.sections
        ? [plural(lock.sections, "more section")]
        : []
      : [
          lock.mcqs
            ? plural(
                lock.mcqs,
                lock.tier === "visitor" ? "practice question" : "more practice question",
              )
            : "",
          lock.cases ? plural(lock.cases, "more clinical case") : "",
        ].filter(Boolean);
  if (!hidden.length) return null;
  const visitor = lock.tier === "visitor";
  const back = encodeURIComponent("/topic/" + slug + (part === "practice" ? "#practice" : ""));
  return (
    <aside className={"lock-notice" + (visitor ? "" : " premium")} aria-label="Locked content">
      {visitor ? <Lock size={20} aria-hidden="true" /> : <Crown size={20} aria-hidden="true" />}
      <div>
        <strong>
          {hidden.join(" and ")} {visitor ? "with a free account" : "with Premium"}
        </strong>
        <p>
          {visitor
            ? "Sign in free to read the full chapter, practise questions and save your progress."
            : "Premium unlocks every question, all cases, offline downloads and revision sheets."}
        </p>
        <a className="primary" href={visitor ? "/signin?return_to=" + back : "/premium"}>
          {visitor ? "Sign in free" : "See Premium plans"}
        </a>
      </div>
    </aside>
  );
}
