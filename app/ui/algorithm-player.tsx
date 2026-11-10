"use client";

import { useState, type ReactNode } from "react";
import { ArrowRight, GitBranch, RotateCcw, Undo2 } from "lucide-react";
import { parseAlgorithm, type AlgorithmNode } from "@/lib/algorithm";

function Outline({ node, inline }: { node: AlgorithmNode; inline: (text: string) => ReactNode }) {
  if (node.kind === "result")
    return (
      <div className="algo-outline-result">
        {node.text.split("\n").map((line, index) => (
          <p key={index}>{inline(line)}</p>
        ))}
      </div>
    );
  return (
    <div className="algo-outline">
      <strong>{inline(node.text)}</strong>
      <ul>
        {node.options.map((option, index) => (
          <li key={index}>
            <span className="algo-outline-choice">{inline(option.label)}</span>
            {option.next && <Outline node={option.next} inline={inline} />}
          </li>
        ))}
      </ul>
    </div>
  );
}

/** Step through a decision algorithm one choice at a time, or view the whole of it. */
export default function AlgorithmPlayer({
  text,
  inline,
}: {
  text: string;
  inline: (text: string) => ReactNode;
}) {
  const root = parseAlgorithm(text);
  /** Indexes of the choices taken so far. */
  const [path, setPath] = useState<number[]>([]);
  const [whole, setWhole] = useState(false);
  if (!root) return <p className="muted">This algorithm has no steps yet.</p>;

  const taken: { question: string; choice: string }[] = [];
  let current: AlgorithmNode | undefined = root;
  for (const choice of path) {
    if (!current || current.kind !== "question") break;
    const option: { label: string; next?: AlgorithmNode } | undefined = current.options[choice];
    if (!option) break;
    taken.push({ question: current.text, choice: option.label });
    current = option.next;
  }

  return (
    <section className="algo" aria-label="Clickable algorithm">
      <header className="algo-head">
        <strong>
          <GitBranch size={15} aria-hidden="true" /> Clickable algorithm
        </strong>
        <button className="text-button" onClick={() => setWhole(!whole)}>
          {whole ? "Step through" : "Show whole algorithm"}
        </button>
      </header>
      {/* The full outline is always in the page for print, search engines and screen readers. */}
      <div className="algo-whole" hidden={!whole}>
        <Outline node={root} inline={inline} />
      </div>
      {!whole && (
        <div className="algo-step">
          {taken.length > 0 && (
            <ol className="algo-path">
              {taken.map((step, index) => (
                <li key={index}>
                  <span>{inline(step.question)}</span>
                  <ArrowRight size={13} aria-hidden="true" />
                  <strong>{inline(step.choice)}</strong>
                </li>
              ))}
            </ol>
          )}
          {current?.kind === "question" ? (
            <div className="algo-question" aria-live="polite">
              <p>{inline(current.text)}</p>
              <div className="algo-options">
                {current.options.map((option, index) => (
                  <button
                    key={index}
                    className="secondary"
                    onClick={() => setPath([...path, index])}
                  >
                    {inline(option.label)}
                  </button>
                ))}
              </div>
            </div>
          ) : (
            <div className="algo-result" role="status">
              {current
                ? current.text.split("\n").map((line, index) => <p key={index}>{inline(line)}</p>)
                : "This branch has no outcome yet."}
            </div>
          )}
          {path.length > 0 && (
            <div className="algo-controls">
              <button className="text-button" onClick={() => setPath(path.slice(0, -1))}>
                <Undo2 size={14} aria-hidden="true" /> Back
              </button>
              <button className="text-button" onClick={() => setPath([])}>
                <RotateCcw size={14} aria-hidden="true" /> Start again
              </button>
            </div>
          )}
        </div>
      )}
    </section>
  );
}
