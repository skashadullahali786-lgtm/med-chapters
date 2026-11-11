"use client";

import { useEffect, useState } from "react";
import { message, request } from "@/lib/client";

type Coverage = {
  subject: string;
  chapters: number;
  topics: { name: string; chapters: { slug: string; title: string; status: string }[] }[];
}[];

/** Manage → Coverage: which checklist topics have a chapter, and which still need one. */
export default function CoverageMap({
  notify,
  onWrite,
}: {
  notify: (text: string) => void;
  /** Fills the chapter prompt for a missing topic and opens the Prompt tab. */
  onWrite?: (subject: string, topic: string) => void;
}) {
  const [data, setData] = useState<Coverage | null>(null);
  const [onlyMissing, setOnlyMissing] = useState(false);
  useEffect(() => {
    request<Coverage>("/api/owner/coverage").then(setData, (error) => notify(message(error)));
    // Loads once when the tab opens.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  if (!data) return <p className="muted">Loading coverage…</p>;
  const all = data.flatMap((subject) => subject.topics);
  const covered = all.filter((topic) => topic.chapters.length).length;
  return (
    <section className="coverage" aria-label="Syllabus coverage">
      <div className="coverage-head">
        <p>
          <strong>
            {covered} of {all.length}
          </strong>{" "}
          checklist topics have at least one chapter (
          {Math.round((covered / Math.max(1, all.length)) * 100)}
          %).
        </p>
        <label className="checkbox-label">
          <input
            type="checkbox"
            checked={onlyMissing}
            onChange={(event) => setOnlyMissing(event.target.checked)}
          />
          Show missing topics only
        </label>
      </div>
      <div className="coverage-grid">
        {data.map((subject) => {
          const done = subject.topics.filter((topic) => topic.chapters.length).length;
          const topics = onlyMissing
            ? subject.topics.filter((topic) => !topic.chapters.length)
            : subject.topics;
          if (onlyMissing && !topics.length) return null;
          return (
            <details key={subject.subject} className="coverage-subject" open={onlyMissing}>
              <summary>
                <strong>{subject.subject}</strong>
                <span className="coverage-meter" aria-hidden="true">
                  <span
                    style={{ width: (done / Math.max(1, subject.topics.length)) * 100 + "%" }}
                  />
                </span>
                <span className="muted">
                  {done}/{subject.topics.length}
                </span>
              </summary>
              <ul>
                {topics.map((topic) => (
                  <li key={topic.name} className={topic.chapters.length ? "has" : "missing"}>
                    <span>{topic.name}</span>
                    {topic.chapters.length ? (
                      <span className="muted">
                        {topic.chapters
                          .slice(0, 3)
                          .map(
                            (chapter) =>
                              chapter.title + (chapter.status === "published" ? "" : " (draft)"),
                          )
                          .join(" · ")}
                      </span>
                    ) : (
                      <span className="coverage-actions">
                        <span className="coverage-missing">Missing</span>
                        {onWrite && (
                          <button
                            type="button"
                            className="secondary"
                            onClick={() => onWrite(subject.subject, topic.name)}
                          >
                            Write this
                          </button>
                        )}
                      </span>
                    )}
                  </li>
                ))}
              </ul>
            </details>
          );
        })}
      </div>
      <p className="muted">
        This is a working checklist of commonly examined NEET-PG and INI-CET topics, not the
        official syllabus. Matching is by keywords in chapter titles and topics, so check “Missing”
        items before writing.
      </p>
    </section>
  );
}
