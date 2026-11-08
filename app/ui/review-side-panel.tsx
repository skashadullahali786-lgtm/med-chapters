"use client";

import { useEffect, useState } from "react";
import { parseBlocks } from "@/lib/blocks";
import {
  articleQualityIssues,
  articleReviewFindings,
  clinicalEvidenceIssues,
} from "@/lib/article-import";
import { message, request } from "@/lib/client";
import type { Article } from "@/lib/content";
import type { ArticleEvidence, SourceRetrieval } from "@/lib/article-evidence";
import type { ReviewSuggestions } from "@/lib/review-suggestions";

export type ReviewDetails = {
  evidence: ArticleEvidence;
  retrieval: SourceRetrieval;
  suggestions: ReviewSuggestions;
};

export default function ReviewSidePanel({
  article,
  current,
}: {
  article: Article;
  current?: ReviewDetails;
}) {
  const [stored, setStored] = useState<ReviewDetails>();
  const [error, setError] = useState("");
  const id = article.id;

  useEffect(() => {
    if (current || !id) return;
    let active = true;
    void request<ReviewDetails>("/api/library/original?id=" + encodeURIComponent(id))
      .then((details) => {
        if (active) setStored(details);
      })
      .catch((failure) => {
        if (active) setError(message(failure));
      });
    return () => {
      active = false;
    };
  }, [current, id]);

  const details = current ?? stored;
  const blocks = parseBlocks(article.body);
  const headings = blocks.filter((block) => block.kind === "heading");
  const normalize = (text: string) =>
    text
      .toLowerCase()
      .replace(/[^\p{L}\p{N}]+/gu, " ")
      .trim();
  const sectionFor = (text: string) => {
    const query = normalize(text);
    if (query.length < 3) return undefined;
    const heading = headings.find((block) => normalize(block.text) === query);
    if (heading) return heading.anchor;
    const index = blocks.findIndex((block) => normalize(block.text).includes(query));
    return index < 0
      ? undefined
      : blocks
          .slice(0, index + 1)
          .reverse()
          .find((block) => block.kind === "heading")?.anchor;
  };
  const location = (text: string) => {
    const anchor = sectionFor(text);
    return anchor ? <a href={"#" + anchor}>{text}</a> : <strong>{text}</strong>;
  };
  const issues = [
    ...articleQualityIssues(article),
    ...(details ? clinicalEvidenceIssues(article, details.evidence) : []),
  ];

  return (
    <aside className="review-preview-panel" aria-label="Chapter review">
      <h2>Review</h2>
      {error && <p role="alert">{error}</p>}
      {!details && id && !error && <p role="status">Loading review details…</p>}
      {issues.length > 0 && (
        <section>
          <h3>Checks</h3>
          <ul>
            {issues.map((issue) => (
              <li key={issue}>{issue}</li>
            ))}
          </ul>
        </section>
      )}
      <section>
        <h3>Needs editorial review</h3>
        <ul>
          {articleReviewFindings(article).map((finding, index) => (
            <li key={index}>
              <strong>{finding.category}</strong>
              <p>{finding.message}</p>
            </li>
          ))}
        </ul>
      </section>
      {!!details?.suggestions.length && (
        <section>
          <h3>Suggestions</h3>
          <ul>
            {details.suggestions.map((item) => (
              <li key={item.id}>
                {location(item.location)} <span className="badge">{item.decision}</span>
                <p>{item.finding}</p>
              </li>
            ))}
          </ul>
        </section>
      )}
      {!!details?.evidence.length && (
        <section>
          <h3>Claim evidence</h3>
          <ul>
            {details.evidence.map((item, index) => (
              <li key={index}>
                {location(item.claim)} <span className="badge">{item.status}</span>
                <p>{[item.source, item.locator].filter(Boolean).join(" · ")}</p>
              </li>
            ))}
          </ul>
        </section>
      )}
      {!!details?.retrieval.some((item) => item.gap) && (
        <section>
          <h3>Retrieval gaps</h3>
          <ul>
            {details.retrieval
              .filter((item) => item.gap)
              .map((item, index) => (
                <li key={index}>
                  <strong>{item.source}</strong>
                  <p>{item.gap}</p>
                </li>
              ))}
          </ul>
        </section>
      )}
      {!!article.flashcards?.length && (
        <section>
          <h3>Flashcards</h3>
          <ol>
            {article.flashcards.map((card, index) => (
              <li key={index}>
                <strong>{card.front}</strong>
                <p>{card.back}</p>
              </li>
            ))}
          </ol>
        </section>
      )}
      {article.references.length > 0 && (
        <section>
          <h3>Citations</h3>
          <ol>
            {article.references.map((item, index) => (
              <li key={index}>
                <a href={"#reference-" + (index + 1)}>{item.title}</a>
              </li>
            ))}
          </ol>
        </section>
      )}
      {!issues.length &&
        !article.references.length &&
        !article.flashcards?.length &&
        details &&
        !details.suggestions.length &&
        !details.evidence.length &&
        !details.retrieval.some((item) => item.gap) && <p>No review items recorded.</p>}
    </aside>
  );
}
