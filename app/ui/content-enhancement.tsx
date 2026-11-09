"use client";

import { useState } from "react";
import { parseBlocks } from "@/lib/blocks";
import { evidenceStatuses, type ArticleEvidence } from "@/lib/article-evidence";
import type { Article } from "@/lib/content";
import {
  articleReviewFindings,
  citedEvidence,
  clinicalEvidenceIssues,
  suggestedEvidenceRows,
  tidyEvidence,
} from "@/lib/article-import";

type Props = {
  article: Article;
  articles: Article[];
  original: string | null;
  issues: string[];
  evidence: ArticleEvidence;
  onEvidenceChange: (evidence: ArticleEvidence) => void;
  onBodyChange: (body: string) => void;
  onRestore: () => void;
};

export default function ContentEnhancement({
  article,
  articles,
  original,
  issues,
  evidence,
  onEvidenceChange,
  onBodyChange,
  onRestore,
}: Props) {
  const [dismissed, setDismissed] = useState<string[]>([]);
  const suggestedRows = suggestedEvidenceRows(article, evidence);
  const tidied = tidyEvidence(article, evidence);
  const removable = evidence.length - tidied.length;
  const [editing, setEditing] = useState<number[]>([]);
  /** A row is still required when removing it would make the chapter flag its claim again. */
  const required = (index: number) => {
    const others = evidence.filter((_, position) => position !== index);
    const claim = evidence[index].claim.trim().toLowerCase();
    return suggestedEvidenceRows(article, others).some((row) => row.trim().toLowerCase() === claim);
  };
  const emptyRows = evidence.filter(
    (entry) =>
      entry.status !== "Verified" &&
      !entry.source.trim() &&
      citedEvidence(article, entry.claim).source,
  ).length;
  const blocks = parseBlocks(article.body);
  const hasHeadings = blocks.some((block) => block.kind === "heading");
  const repeated = [
    ...new Set(
      blocks
        .filter((block) => block.kind === "paragraph")
        .map((block) => block.text.trim())
        .filter((text, index, all) => all.indexOf(text) < index),
    ),
  ];
  const priorities = [
    ...new Set(
      article.body
        .split("\n")
        .filter((line) =>
          /\b\d+(?:\.\d+)?\s*(?:mg|mcg|µg|g|mL|mmHg|mmol\/L)\b|\b(?:diagnostic criteria|contraindicat\w*|first.line|management|treatment algorithm)\b/i.test(
            line,
          ),
        ),
    ),
  ];
  const related = articles
    .filter(
      (item) =>
        item.status === "published" &&
        item.slug !== article.slug &&
        item.subject === article.subject &&
        item.system.toLowerCase() === article.system.toLowerCase(),
    )
    .slice(0, 3);
  const suggestions = related.filter(
    (item) => !dismissed.includes(item.slug) && !article.body.includes("/topic/" + item.slug),
  );

  return (
    <details id="enhance-review" className="structured-fields">
      <summary>Enhance &amp; review</summary>
      <ul>
        <li>
          Structure ·{" "}
          {hasHeadings ? "Headings present" : "Needs review · add headings for distinct concepts"}
        </li>
        <li>
          Repetition ·{" "}
          {repeated.length
            ? `Needs review · ${repeated.length} repeated passages`
            : "No exact repeated paragraphs found"}
        </li>
        <li>
          References ·{" "}
          {article.references.length
            ? "Confirm each citation supports the associated claim"
            : "Needs review · no references supplied"}
        </li>
        <li>Questions · {article.mcqs.length} added. Review clinical ambiguity and distractors.</li>
        <li>
          Illustrations ·{" "}
          {blocks.filter((block) => ["image", "flow", "tree"].includes(block.kind)).length} added.
          Check labels, placement and reuse rights.
        </li>
      </ul>
      <p className="muted evidence-help">
        Review tips. Only the &quot;Before publishing&quot; list under the publish button blocks
        publishing.
      </p>
      <ul className="note-review-findings">
        {[
          ...articleReviewFindings(article).map((item) => `${item.category} · ${item.message}`),
          ...clinicalEvidenceIssues(article, evidence),
        ].map((finding, index) => (
          <li key={index}>{finding}</li>
        ))}
      </ul>
      {issues.length > 0 && (
        <ul>
          {issues.map((issue) => (
            <li key={issue}>{issue}</li>
          ))}
        </ul>
      )}
      {repeated.length > 0 && (
        <details>
          <summary>Repeated passages</summary>
          <ul>
            {repeated.map((text) => (
              <li key={text}>{text}</li>
            ))}
          </ul>
        </details>
      )}
      {priorities.length > 0 && (
        <details>
          <summary>Priority clinical review ({priorities.length})</summary>
          <ul>
            {priorities.map((line) => (
              <li key={line}>{line}</li>
            ))}
          </ul>
        </details>
      )}
      {article.references.length > 0 && (
        <details>
          <summary>Reference lookup</summary>
          <ul>
            {article.references.map((reference, index) => (
              <li key={index}>
                [{index + 1}]{" "}
                {/^https:\/\//i.test(reference.url) ? (
                  <a href={reference.url} target="_blank" rel="noreferrer">
                    {reference.title}
                  </a>
                ) : (
                  <span>{reference.title} · Incomplete link</span>
                )}
                {" · "}
                <a
                  href={
                    reference.pmid
                      ? "https://pubmed.ncbi.nlm.nih.gov/" + reference.pmid + "/"
                      : reference.doi
                        ? "https://doi.org/" + encodeURIComponent(reference.doi)
                        : reference.isbn
                          ? "https://search.worldcat.org/search?q=" +
                            encodeURIComponent("bn:" + reference.isbn)
                          : "https://pubmed.ncbi.nlm.nih.gov/?term=" +
                            encodeURIComponent(reference.title)
                  }
                  target="_blank"
                  rel="noreferrer"
                >
                  Check metadata
                </a>
              </li>
            ))}
          </ul>
        </details>
      )}
      <details
        id="claim-evidence"
        open={
          evidence.some((entry) => entry.status !== "Verified") ||
          suggestedRows.length > 0 ||
          undefined
        }
      >
        <summary>
          Claim evidence ({evidence.filter((entry) => entry.status === "Verified").length}/
          {evidence.length} verified)
        </summary>
        <p className="muted evidence-help">
          Rows are pre-filled from the references each section cites. Read the section against those
          sources, correct the source or page if needed, then click Verify. One &quot;Section:
          …&quot; row covers every dose and criterion in that section.
        </p>
        {suggestedRows.length > 0 && (
          <button
            className="primary"
            disabled={evidence.length + suggestedRows.length > 60}
            onClick={() =>
              onEvidenceChange([
                ...evidence,
                ...suggestedRows.map((claim) => {
                  const { source, locator } = citedEvidence(article, claim);
                  return { claim, source, locator, status: "Needs review" as const };
                }),
              ])
            }
          >
            Add {suggestedRows.length} checklist row{suggestedRows.length === 1 ? "" : "s"} for
            flagged claims
          </button>
        )}
        {emptyRows > 0 && (
          <button
            className="secondary"
            onClick={() =>
              onEvidenceChange(
                evidence.map((entry) => {
                  if (entry.status === "Verified" || entry.source.trim()) return entry;
                  const { source, locator } = citedEvidence(article, entry.claim);
                  return { ...entry, source, locator: entry.locator || locator };
                }),
              )
            }
          >
            Fill {emptyRows} empty row{emptyRows === 1 ? "" : "s"} from the chapter&apos;s citations
          </button>
        )}
        {removable > 0 && (
          <button className="secondary" onClick={() => onEvidenceChange(tidied)}>
            Remove {removable} duplicate or unneeded row{removable === 1 ? "" : "s"}
          </button>
        )}
        <datalist id="evidence-sources">
          {article.references.map((reference, index) => (
            <option key={index} value={reference.title} />
          ))}
        </datalist>
        {evidence.map((entry, index) => {
          const update = (change: Partial<ArticleEvidence[number]>) =>
            onEvidenceChange(
              evidence.map((item, position) =>
                position === index ? { ...item, ...change } : item,
              ),
            );
          if (entry.status === "Verified" && !editing.includes(index))
            return (
              <div key={index} className="evidence-done">
                <span>
                  ✓ <strong>{entry.claim.replace(/^Section:\s*/, "")}</strong>
                  <span className="muted">
                    {" "}
                    · {entry.source.slice(0, 80)}
                    {entry.source.length > 80 ? "…" : ""} · {entry.locator.slice(0, 40)}
                  </span>
                </span>
                <span className="button-row">
                  <button className="text-button" onClick={() => setEditing([...editing, index])}>
                    Edit
                  </button>
                  <button
                    className="text-button"
                    title={
                      required(index)
                        ? "Removing it unverifies this part; it will need checking again to publish."
                        : undefined
                    }
                    onClick={() =>
                      onEvidenceChange(evidence.filter((_, position) => position !== index))
                    }
                  >
                    Remove
                  </button>
                </span>
              </div>
            );
          return (
            <fieldset key={index} className="structured-fields">
              <legend>Claim {index + 1}</legend>
              <label>
                Claim
                <textarea
                  value={entry.claim}
                  maxLength={1000}
                  onChange={(event) =>
                    update({ claim: event.target.value, status: "Needs review" })
                  }
                />
              </label>
              <div className="form-grid">
                <label>
                  Source
                  <input
                    value={entry.source}
                    list="evidence-sources"
                    placeholder="Pick a reference or type a source"
                    maxLength={500}
                    onChange={(event) =>
                      update({ source: event.target.value, status: "Needs review" })
                    }
                  />
                </label>
                <label>
                  Page or section
                  <input
                    value={entry.locator}
                    maxLength={500}
                    onChange={(event) =>
                      update({ locator: event.target.value, status: "Needs review" })
                    }
                  />
                </label>
                <label>
                  Evidence status
                  <select
                    value={entry.status}
                    onChange={(event) =>
                      update({ status: event.target.value as ArticleEvidence[number]["status"] })
                    }
                  >
                    {evidenceStatuses.map((status) => (
                      <option
                        key={status}
                        disabled={
                          status === "Verified" && (!entry.source.trim() || !entry.locator.trim())
                        }
                      >
                        {status}
                      </option>
                    ))}
                  </select>
                </label>
              </div>
              <div className="button-row">
                <button
                  className="primary"
                  disabled={
                    entry.status === "Verified" || !entry.source.trim() || !entry.locator.trim()
                  }
                  title={
                    !entry.source.trim() || !entry.locator.trim()
                      ? "Add the source and page or section first"
                      : undefined
                  }
                  onClick={() => {
                    update({ status: "Verified" });
                    setEditing(editing.filter((item) => item !== index));
                  }}
                >
                  {entry.status === "Verified" ? "Verified ✓" : "Verify"}
                </button>
                {index > 0 && !entry.source && evidence[index - 1].source && (
                  <button
                    className="secondary"
                    onClick={() => update({ source: evidence[index - 1].source })}
                  >
                    Same source as above
                  </button>
                )}
                {entry.status !== "Verified" && (
                  <button
                    className="secondary"
                    title="For parts you checked from your own clinical knowledge. Recorded as such in the revision history."
                    onClick={() => {
                      update({
                        source: entry.source.trim() || "Editor's own clinical review",
                        locator: "Reviewed by editor without a specific page",
                        status: "Verified",
                      });
                      setEditing(editing.filter((item) => item !== index));
                    }}
                  >
                    I reviewed it myself
                  </button>
                )}
                <button
                  className="secondary"
                  onClick={() =>
                    onEvidenceChange(evidence.filter((_, position) => position !== index))
                  }
                >
                  Remove
                </button>
                {required(index) && (
                  <span className="muted evidence-required">
                    Needed to publish: this part has doses or thresholds.
                  </span>
                )}
              </div>
            </fieldset>
          );
        })}
        <button
          className="secondary"
          disabled={evidence.length >= 60}
          onClick={() =>
            onEvidenceChange([
              ...evidence,
              { claim: "", source: "", locator: "", status: "Needs review" },
            ])
          }
        >
          Add claim
        </button>
      </details>
      {suggestions.length > 0 && (
        <details>
          <summary>Related chapters</summary>
          {suggestions.map((item) => (
            <div className="managed-article" key={item.slug}>
              <span>{item.title}</span>
              <div className="button-row">
                <button
                  className="secondary"
                  onClick={() => {
                    const title = item.title.replace(/[\[\]\n]/g, "");
                    onBodyChange(
                      article.body.trimEnd() + "\n\n[" + title + "](/topic/" + item.slug + ")",
                    );
                  }}
                >
                  Add link
                </button>
                <button
                  className="secondary"
                  onClick={() => setDismissed((current) => [...current, item.slug])}
                >
                  Dismiss
                </button>
              </div>
            </div>
          ))}
        </details>
      )}
      {original !== null && (
        <details>
          <summary>Compare with original import</summary>
          <div className="form-grid">
            <label>
              Original import
              <textarea className="code-editor" value={original} readOnly />
            </label>
            <label>
              Current chapter
              <textarea
                className="code-editor"
                value={article.body}
                onChange={(event) => onBodyChange(event.target.value)}
              />
            </label>
          </div>
          <button className="secondary" onClick={onRestore}>
            Restore original in editor
          </button>
        </details>
      )}
    </details>
  );
}
