"use client";

import { useEffect, useRef, useState } from "react";
import { ArrowRight, Check, X } from "lucide-react";
import type { TestMode, TestQuestion } from "@/lib/mock-test";
import { message, post } from "@/lib/client";
import FlagQuestion from "./flag-question";
import { SubjectBreakdown } from "./mock-test";

const clean = (text: string) => text.replace(/\s*\[\d+(?:\s*[,–-]\s*\d+)*\]/g, "");

/** Tutor mode: one question at a time, the answer and explanation shown straight after. */
export default function TutorTest({
  questions,
  mode,
  subject,
  flags = [],
}: {
  questions: TestQuestion[];
  mode: TestMode;
  subject: string;
  flags?: string[];
}) {
  const [current, setCurrent] = useState(0);
  const [answers, setAnswers] = useState<Record<number, number>>({});
  const [done, setDone] = useState(false);
  const [error, setError] = useState("");
  const started = useRef(0);
  useEffect(() => {
    started.current = Date.now();
  }, []);
  const top = useRef<HTMLDivElement>(null);
  const q = questions[current];
  const chosen = answers[current];
  const correct = questions.filter((item, index) => answers[index] === item.answer).length;

  useEffect(() => {
    if (!done) return;
    top.current?.scrollIntoView({ block: "start" });
    post("/api/test-results", {
      mode,
      subject,
      seconds: Math.round((Date.now() - started.current) / 1000),
      answers: questions.map((item, index) => ({
        slug: item.slug,
        index: item.index,
        selected: answers[index] ?? null,
      })),
    }).catch((failure) => setError(message(failure)));
    // Runs once, when the test ends.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [done]);

  if (done) {
    const attempted = Object.keys(answers).length;
    return (
      <div className="test-results" ref={top}>
        <div className="test-card test-score" role="status">
          <strong>
            {correct} / {questions.length}
          </strong>
          <span className="test-marks">
            NEET-PG marking: <strong>{correct * 4 - (attempted - correct)}</strong> /{" "}
            {questions.length * 4}
          </span>
          {error && <span className="error-text">{error}</span>}
          {attempted > correct && (
            <span className="muted">Wrong answers were added to Revision → Missed.</span>
          )}
          <SubjectBreakdown questions={questions} answers={answers} />
          <div className="test-actions">
            <a
              className="primary"
              href="/test"
              onClick={(event) => {
                event.preventDefault();
                const url = new URL(location.href);
                url.searchParams.delete("seed");
                location.assign(url.pathname + url.search);
              }}
            >
              New test
            </a>
            <a className="secondary" href="/progress">
              Your weak areas
            </a>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="tutor" ref={top}>
      <div className="tutor-progress" aria-label={`Question ${current + 1} of ${questions.length}`}>
        <span className="tutor-dashes" aria-hidden="true">
          {questions.map((item, index) => (
            <i
              key={index}
              className={
                answers[index] === undefined
                  ? index === current
                    ? "now"
                    : ""
                  : answers[index] === item.answer
                    ? "right"
                    : "wrong"
              }
            />
          ))}
        </span>
        <span>
          {current + 1}/{questions.length}
        </span>
      </div>
      <article className="tutor-card">
        {q.case && <p className="tutor-case">{clean(q.case)}</p>}
        <h2>{clean(q.question)}</h2>
        <div className="tutor-options" role="radiogroup">
          {q.options.map((option, index) => {
            const state =
              chosen === undefined
                ? ""
                : index === q.answer
                  ? "right"
                  : index === chosen
                    ? "wrong"
                    : "dim";
            return (
              <button
                key={index}
                type="button"
                role="radio"
                aria-checked={chosen === index}
                disabled={chosen !== undefined}
                className={"tutor-option " + state}
                onClick={() => setAnswers({ ...answers, [current]: index })}
              >
                <b>{String.fromCharCode(65 + index)}</b>
                <span>{clean(option)}</span>
                {state === "right" && <Check size={16} aria-label="Correct answer" />}
                {state === "wrong" && <X size={16} aria-label="Your answer" />}
              </button>
            );
          })}
        </div>
        {chosen !== undefined && (
          <div className="tutor-explain" role="status">
            <p className={chosen === q.answer ? "tutor-verdict right" : "tutor-verdict wrong"}>
              {chosen === q.answer
                ? "Correct."
                : `Not quite — the answer is ${String.fromCharCode(65 + q.answer)}.`}
            </p>
            <p>{clean(q.explanations[q.answer])}</p>
            {chosen !== q.answer && q.explanations[chosen] && (
              <p className="muted">
                Why not {String.fromCharCode(65 + chosen)}: {clean(q.explanations[chosen])}
              </p>
            )}
            {q.takeaway && (
              <p className="muted">
                Takeaway: {clean(q.takeaway)} · <a href={"/topic/" + q.slug}>{q.chapter}</a>
              </p>
            )}
            <div className="tutor-actions">
              <FlagQuestion
                slug={q.slug}
                index={q.index}
                initial={flags.includes(q.slug + "#" + q.index)}
              />
              {current + 1 < questions.length && (
                <button type="button" className="text-button" onClick={() => setDone(true)}>
                  End test
                </button>
              )}
              <button
                type="button"
                className="primary"
                onClick={() => {
                  if (current + 1 < questions.length) {
                    setCurrent(current + 1);
                    top.current?.scrollIntoView({ block: "start", behavior: "smooth" });
                  } else setDone(true);
                }}
              >
                {current + 1 < questions.length ? "Next" : "See result"}{" "}
                <ArrowRight size={16} aria-hidden="true" />
              </button>
            </div>
          </div>
        )}
        {chosen === undefined && (
          <div className="tutor-actions">
            <button
              type="button"
              className="secondary"
              onClick={() =>
                current + 1 < questions.length ? setCurrent(current + 1) : setDone(true)
              }
            >
              Skip
            </button>
            <button type="button" className="text-button" onClick={() => setDone(true)}>
              End test
            </button>
          </div>
        )}
      </article>
    </div>
  );
}
