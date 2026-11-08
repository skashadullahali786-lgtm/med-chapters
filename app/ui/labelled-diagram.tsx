"use client";

import { useState, type ReactNode } from "react";
import { Eye, RotateCcw, Target } from "lucide-react";
import { diagramImage, parseDiagram } from "@/lib/diagram";

type Test = {
  order: number[];
  step: number;
  correct: number;
  wrong: number | null;
  done: number[];
};

/**
 * Labelled diagram with two modes:
 * - Study: numbered markers and a matching legend; selecting either highlights both.
 * - Test me: labels are hidden; find each named structure on the image (image occlusion).
 */
export default function LabelledDiagram({
  text,
  inline,
}: {
  text: string;
  inline: (value: string) => ReactNode;
}) {
  const diagram = parseDiagram(text);
  const image = diagramImage(diagram);
  const [active, setActive] = useState<number | null>(null);
  const [test, setTest] = useState<Test | null>(null);
  const caption = diagram.caption || "Labelled diagram";

  if (!image)
    return (
      <p className="diagram-missing">
        {caption}: image unavailable{diagram.points.length ? "" : " and no labels added"}.
      </p>
    );

  function start() {
    const order = diagram.points.map((_, index) => index);
    for (let i = order.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [order[i], order[j]] = [order[j], order[i]];
    }
    setActive(null);
    setTest({ order, step: 0, correct: 0, wrong: null, done: [] });
  }

  function choose(index: number) {
    if (!test) {
      setActive(active === index ? null : index);
      return;
    }
    const target = test.order[test.step];
    if (target === undefined || test.done.includes(index)) return;
    if (index === target)
      setTest({
        ...test,
        step: test.step + 1,
        correct: test.correct + (test.wrong === null ? 1 : 0),
        wrong: null,
        done: [...test.done, index],
      });
    else setTest({ ...test, wrong: index });
  }

  const target = test ? test.order[test.step] : undefined;
  const finished = test && target === undefined;

  return (
    <div className="labelled-diagram" role="group" aria-label={caption}>
      <div className="labelled-diagram-bar">
        <strong>{caption}</strong>
        {diagram.points.length > 1 &&
          (test ? (
            <button className="text-button" onClick={() => setTest(null)}>
              <Eye size={15} aria-hidden="true" /> Show labels
            </button>
          ) : (
            <button className="secondary" onClick={start}>
              <Target size={15} aria-hidden="true" /> Test me
            </button>
          ))}
      </div>
      {test && (
        <p className="labelled-diagram-prompt" aria-live="polite">
          {finished ? (
            <>
              Score {test.correct} / {diagram.points.length} on first try.{" "}
              <button className="text-button" onClick={start}>
                <RotateCcw size={14} aria-hidden="true" /> Try again
              </button>
            </>
          ) : (
            <>
              Find <strong>{inline(diagram.points[target!].label)}</strong>
              {test.wrong !== null && (
                <span className="labelled-diagram-wrong"> — not that one</span>
              )}
              <span className="labelled-diagram-count">
                {test.step + 1} of {diagram.points.length}
              </span>
            </>
          )}
        </p>
      )}
      <div className="labelled-diagram-canvas">
        <img src={image} alt={caption} loading="lazy" />
        {diagram.points.map((point, index) => {
          const state = test
            ? test.done.includes(index)
              ? "done"
              : test.wrong === index
                ? "wrong"
                : "hidden"
            : active === index
              ? "active"
              : "";
          return (
            <button
              key={index}
              type="button"
              className={"diagram-marker " + state}
              style={{ left: point.x + "%", top: point.y + "%" }}
              aria-label={
                test && state !== "done" ? `Marker ${index + 1}` : `${index + 1}: ${point.label}`
              }
              aria-pressed={!test ? active === index : undefined}
              onClick={() => choose(index)}
            >
              {index + 1}
            </button>
          );
        })}
      </div>
      <ol className="labelled-diagram-legend">
        {diagram.points.map((point, index) => (
          <li key={index} className={active === index ? "active" : ""}>
            <button
              type="button"
              onClick={() => !test && setActive(active === index ? null : index)}
            >
              <span className="diagram-legend-number">{index + 1}</span>
              {test && !test.done.includes(index) ? (
                <span className="diagram-legend-hidden">Hidden</span>
              ) : (
                inline(point.label)
              )}
            </button>
          </li>
        ))}
      </ol>
      {diagram.credit && <p className="image-credit">{diagram.credit}</p>}
    </div>
  );
}
