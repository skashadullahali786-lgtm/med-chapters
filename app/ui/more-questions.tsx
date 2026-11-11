"use client";

import { useState } from "react";
import { Sparkles } from "lucide-react";
import { articleSchema, type Article } from "@/lib/content";
import { moreQuestionsPrompt } from "@/lib/review-prompts";

type Question = Article["mcqs"][number];
const questionSchema = articleSchema.shape.mcqs.element;
export const maxQuestions = 30;

/** Editor: copy a prompt for more questions, paste the AI's answer, and add them to the draft. */
export default function MoreQuestions({
  draft,
  onAdd,
  notify,
}: {
  draft: Article;
  onAdd: (questions: Question[]) => void;
  notify: (text: string) => void;
}) {
  const room = maxQuestions - draft.mcqs.length;
  const [count, setCount] = useState(Math.min(10, Math.max(1, room)));
  const [pasted, setPasted] = useState("");
  const [error, setError] = useState("");
  if (room <= 0)
    return (
      <p className="muted">This chapter already has the maximum of {maxQuestions} questions.</p>
    );

  async function copy() {
    const text = moreQuestionsPrompt(
      draft,
      draft.mcqs.map((question) => question.question),
      Math.min(count, room),
    );
    await navigator.clipboard.writeText(text).then(
      () => notify("Prompt copied. Paste it into ChatGPT, Claude or Gemini."),
      () => notify("Could not copy. Select the text manually."),
    );
  }

  function add() {
    setError("");
    let value: unknown;
    try {
      const json = pasted.trim().replace(/^```(?:json)?\s*|\s*```$/g, "");
      value = JSON.parse(json);
    } catch {
      setError("That is not valid JSON. Paste only the array the AI returned.");
      return;
    }
    const list = Array.isArray(value)
      ? value
      : value && typeof value === "object" && Array.isArray((value as { mcqs?: unknown }).mcqs)
        ? (value as { mcqs: unknown[] }).mcqs
        : null;
    if (!list?.length) {
      setError("No questions found. The answer should be a JSON array of questions.");
      return;
    }
    const existing = new Set(draft.mcqs.map((question) => question.question.trim().toLowerCase()));
    const added: Question[] = [];
    for (const [index, item] of list.entries()) {
      const parsed = questionSchema.safeParse(item);
      if (!parsed.success) {
        const issue = parsed.error.issues[0];
        setError(`Question ${index + 1}: ${issue.path.join(" → ") || "item"} — ${issue.message}`);
        return;
      }
      if (existing.has(parsed.data.question.trim().toLowerCase())) continue;
      added.push(parsed.data);
    }
    const kept = added.slice(0, room);
    onAdd(kept);
    setPasted("");
    notify(
      `Added ${kept.length} question${kept.length === 1 ? "" : "s"} to the draft${added.length > kept.length ? ` (${added.length - kept.length} over the limit left out)` : ""}. Check them, then save.`,
    );
  }

  return (
    <div className="more-questions">
      <p className="muted">
        {draft.mcqs.length} of {maxQuestions} questions. Ask an AI for more, paste its answer, then
        check each one before saving.
      </p>
      <div className="more-questions-row">
        <label>
          How many
          <select value={count} onChange={(event) => setCount(Number(event.target.value))}>
            {[5, 10, 15, 20]
              .filter((n) => n <= room || n === 5)
              .map((n) => (
                <option key={n} value={Math.min(n, room)}>
                  {Math.min(n, room)}
                </option>
              ))}
          </select>
        </label>
        <button
          type="button"
          className="secondary"
          onClick={() => void copy()}
          disabled={!draft.body.trim()}
        >
          <Sparkles size={15} aria-hidden="true" /> Copy “more questions” prompt
        </button>
      </div>
      <textarea
        rows={5}
        placeholder="Paste the JSON array the AI returned"
        value={pasted}
        onChange={(event) => setPasted(event.target.value)}
      />
      {error && (
        <p className="auth-error" role="alert">
          {error}
        </p>
      )}
      <button type="button" className="primary" disabled={!pasted.trim()} onClick={add}>
        Add to draft
      </button>
    </div>
  );
}
