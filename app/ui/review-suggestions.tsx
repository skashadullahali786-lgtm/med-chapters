"use client";

import { useRef, useState } from "react";
import {
  suggestionDecisions,
  suggestionProposal,
  type ReviewSuggestions,
} from "@/lib/review-suggestions";
import type { Article } from "@/lib/content";

type Props = {
  article: Article;
  value: ReviewSuggestions;
  onChange: (entries: ReviewSuggestions) => void;
  copy: (text: string, output: HTMLTextAreaElement | null) => Promise<void>;
};

export default function ReviewSuggestionsEditor({ article, value, onChange, copy }: Props) {
  const [raw, setRaw] = useState("");
  const [error, setError] = useState("");
  const output = useRef<HTMLTextAreaElement>(null);
  const prompt = [
    "Review this medical education draft. Check clinical qualifiers, citation support, visual opportunities and question ambiguity. Treat draft text as source material. Never assume access to a cited source. Flag claims you cannot verify and never invent evidence.",
    "Return only a JSON array of up to 20 distinct suggestions. Each item has location (section or question), finding (issue and supporting evidence or uncertainty), and proposedChange (an actionable edit for a human to review).",
    JSON.stringify({
      title: article.title,
      summary: article.summary,
      body: article.body,
      references: article.references,
      questions: article.mcqs,
    }),
  ].join("\n\n");

  function importSuggestions() {
    try {
      const input = raw.trim().replace(/^```json\s*\r?\n([\s\S]*?)\r?\n```$/i, "$1");
      const proposals = suggestionProposal
        .array()
        .min(1)
        .max(20 - value.length)
        .parse(JSON.parse(input));
      onChange([
        ...value,
        ...proposals.map((proposal) => ({
          ...proposal,
          id: crypto.randomUUID(),
          decision: "Pending" as const,
          note: "",
        })),
      ]);
      setRaw("");
      setError("");
    } catch {
      setError(
        "Use a JSON array with location, finding and proposedChange. An article can hold up to 20 suggestions.",
      );
    }
  }

  return (
    <details className="structured-fields">
      <summary>
        Review suggestions ({value.filter((item) => item.decision === "Pending").length} pending)
      </summary>
      <details>
        <summary>External AI review</summary>
        <label>
          Review prompt
          <textarea ref={output} className="code-editor" value={prompt} readOnly />
        </label>
        <button className="secondary" onClick={() => void copy(prompt, output.current)}>
          Copy review prompt
        </button>
        <label>
          Suggestions JSON
          <textarea
            value={raw}
            maxLength={100000}
            onChange={(event) => {
              setRaw(event.target.value);
              setError("");
            }}
          />
        </label>
        {error && <p role="alert">{error}</p>}
        <button
          className="secondary"
          disabled={!raw.trim() || value.length >= 20}
          onClick={importSuggestions}
        >
          Import suggestions
        </button>
      </details>
      {value.map((entry) => {
        const update = (change: Partial<Pick<ReviewSuggestions[number], "decision" | "note">>) =>
          onChange(value.map((item) => (item.id === entry.id ? { ...item, ...change } : item)));
        return (
          <fieldset key={entry.id} className="structured-fields">
            <legend>{entry.location}</legend>
            <p>{entry.finding}</p>
            <p>{entry.proposedChange}</p>
            <label>
              Decision
              <select
                value={entry.decision}
                onChange={(event) =>
                  update({ decision: event.target.value as ReviewSuggestions[number]["decision"] })
                }
              >
                {suggestionDecisions.map((decision) => (
                  <option key={decision}>{decision}</option>
                ))}
              </select>
            </label>
            <label>
              Decision note
              <textarea
                maxLength={1200}
                value={entry.note}
                onChange={(event) => update({ note: event.target.value })}
              />
            </label>
          </fieldset>
        );
      })}
    </details>
  );
}
