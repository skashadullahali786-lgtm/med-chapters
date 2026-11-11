"use client";

import { useState } from "react";
import { ArrowRight, Check, X } from "lucide-react";
import type { ImageQuestion } from "@/lib/image-quiz";

/** Spot diagnosis: name what the photo shows, with the answer straight after. */
export default function ImageQuiz({ questions }: { questions: ImageQuestion[] }) {
  const [current, setCurrent] = useState(0);
  const [answers, setAnswers] = useState<Record<number, number>>({});
  const [done, setDone] = useState(false);
  const q = questions[current];
  const chosen = answers[current];
  const score = questions.filter((item, index) => answers[index] === item.answer).length;
  if (done)
    return (
      <div className="test-card test-score" role="status">
        <strong>
          {score} / {questions.length}
        </strong>
        <span className="muted">Photos you missed link back to their chapters below.</span>
        <ul className="image-quiz-missed">
          {questions
            .filter((item, index) => answers[index] !== item.answer)
            .map((item) => (
              <li key={item.source}>
                <a href={"/topic/" + item.slug}>
                  {item.options[item.answer]} · {item.chapter}
                </a>
              </li>
            ))}
        </ul>
        <div className="test-actions">
          <a className="primary" href="/test/images">
            New quiz
          </a>
          <a className="secondary" href="/test">
            Mock tests
          </a>
        </div>
      </div>
    );
  return (
    <div className="tutor image-quiz">
      <div className="tutor-progress">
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
        <figure className="image-quiz-photo">
          <img src={q.source} alt="Photo to identify" />
          {q.credit && <figcaption className="muted">{q.credit}</figcaption>}
        </figure>
        <h2>What does this photo show?</h2>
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
                key={option}
                type="button"
                role="radio"
                aria-checked={chosen === index}
                disabled={chosen !== undefined}
                className={"tutor-option " + state}
                onClick={() => setAnswers({ ...answers, [current]: index })}
              >
                <b>{String.fromCharCode(65 + index)}</b>
                <span>{option}</span>
                {state === "right" && <Check size={16} aria-label="Correct answer" />}
                {state === "wrong" && <X size={16} aria-label="Your answer" />}
              </button>
            );
          })}
        </div>
        {chosen !== undefined && (
          <div className="tutor-actions">
            <a className="muted" href={"/topic/" + q.slug}>
              From: {q.chapter}
            </a>
            <button
              type="button"
              className="primary"
              onClick={() =>
                current + 1 < questions.length ? setCurrent(current + 1) : setDone(true)
              }
            >
              {current + 1 < questions.length ? "Next" : "See result"}{" "}
              <ArrowRight size={16} aria-hidden="true" />
            </button>
          </div>
        )}
      </article>
    </div>
  );
}
