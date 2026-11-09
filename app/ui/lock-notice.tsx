import { Crown, Lock } from "lucide-react";
import type { ChapterLock } from "@/lib/gating";

const plural = (count: number, word: string) => `${count} ${word}${count === 1 ? "" : "s"}`;

/**
 * Shows a blurred glimpse of what the reader's plan hides, with the way to unlock it.
 * Only the teaser the server chose (titles, a short excerpt, question stems) is ever sent.
 */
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
  const preview = lock.preview;
  const [first, ...rest] = preview?.headings ?? [];

  return (
    <div className={"lock-teaser " + part}>
      {part === "notes" && first && (
        <div className="lock-teaser-glimpse" aria-hidden="true" inert>
          <h2>{first}</h2>
          {preview?.excerpt && <p className="lock-teaser-text">{preview.excerpt}</p>}
          <div className="lock-teaser-lines">
            <span />
            <span />
            <span />
          </div>
          {rest.length > 0 && (
            <ul className="lock-teaser-headings">
              {rest.map((heading) => (
                <li key={heading}>
                  <Lock size={13} /> {heading}
                </li>
              ))}
            </ul>
          )}
        </div>
      )}
      {part === "practice" && lock.mcqs > 0 && (
        <div className="lock-teaser-glimpse" aria-hidden="true" inert>
          {(preview?.questions.length ? preview.questions : ["", ""]).map((stem, index) => (
            <div className="lock-teaser-question" key={index}>
              <p>{stem || "Practice question"}</p>
              <span />
              <span />
              <span />
              <span />
            </div>
          ))}
        </div>
      )}
      <aside className={"lock-notice" + (visitor ? "" : " premium")} aria-label="Locked content">
        {visitor ? <Lock size={20} aria-hidden="true" /> : <Crown size={20} aria-hidden="true" />}
        <div>
          <strong>
            {hidden.join(" and ")} {visitor ? "with a free account" : "with Premium"}
          </strong>
          <p>
            {visitor
              ? "Sign in free with Google to read the full chapter, practise questions and save your progress."
              : "Premium unlocks every question, all cases, timed mock tests, offline downloads and revision sheets."}
          </p>
          <a className="primary" href={visitor ? "/signin?return_to=" + back : "/premium"}>
            {visitor ? "Sign in free — 10 seconds" : "See Premium · from ₹49"}
          </a>
        </div>
      </aside>
    </div>
  );
}
