"use client";

import { useState, type ReactNode } from "react";
import { Eye, RotateCcw, Tag, Target } from "lucide-react";
import { diagramImage, parseDiagram } from "@/lib/diagram";

/** "Name it": one marker is highlighted and the reader picks its name from a few choices. */
type Naming = { order: number[]; step: number; correct: number; picked: number | null };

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
 * - Name it: a marker is highlighted; choose its name from up to four labels.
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
  const [naming, setNaming] = useState<Naming | null>(null);
  const caption = diagram.caption || "Labelled diagram";

  if (!image)
    return (
      <p className="diagram-missing">
        {caption}: image unavailable{diagram.points.length ? "" : " and no labels added"}.
      </p>
    );

  function shuffled() {
    const order = diagram.points.map((_, index) => index);
    for (let i = order.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [order[i], order[j]] = [order[j], order[i]];
    }
    return order;
  }
  function start() {
    setActive(null);
    setNaming(null);
    setTest({ order: shuffled(), step: 0, correct: 0, wrong: null, done: [] });
  }
  function startNaming() {
    setActive(null);
    setTest(null);
    setNaming({ order: shuffled(), step: 0, correct: 0, picked: null });
  }
  const namingTarget = naming ? naming.order[naming.step] : undefined;
  // The right label plus the next few in the shuffled order, shown in marker-number order.
  const choices =
    naming && namingTarget !== undefined
      ? [0, 1, 2, 3]
          .map((offset) => naming.order[(naming.step + offset) % naming.order.length])
          .filter((value, index, list) => list.indexOf(value) === index)
          .sort((a, b) => a - b)
      : [];

  function choose(index: number) {
    if (naming) return;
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
          (test || naming ? (
            <button
              className="text-button"
              onClick={() => {
                setTest(null);
                setNaming(null);
              }}
            >
              <Eye size={15} aria-hidden="true" /> Show labels
            </button>
          ) : (
            <span className="labelled-diagram-modes">
              <button className="secondary" onClick={start}>
                <Target size={15} aria-hidden="true" /> Find it
              </button>
              <button className="secondary" onClick={startNaming}>
                <Tag size={15} aria-hidden="true" /> Name it
              </button>
            </span>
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
      {naming && (
        <div className="labelled-diagram-prompt naming" aria-live="polite">
          {namingTarget === undefined ? (
            <p>
              Score {naming.correct} / {diagram.points.length}.{" "}
              <button className="text-button" onClick={startNaming}>
                <RotateCcw size={14} aria-hidden="true" /> Try again
              </button>
            </p>
          ) : (
            <>
              <p>
                What is marker <strong>{namingTarget + 1}</strong>?
                <span className="labelled-diagram-count">
                  {naming.step + 1} of {diagram.points.length}
                </span>
              </p>
              <div className="naming-options">
                {choices.map((choice) => (
                  <button
                    key={choice}
                    className={
                      "secondary" +
                      (naming.picked === null
                        ? ""
                        : choice === namingTarget
                          ? " right"
                          : choice === naming.picked
                            ? " wrong"
                            : "")
                    }
                    disabled={naming.picked !== null}
                    onClick={() =>
                      setNaming({
                        ...naming,
                        picked: choice,
                        correct: naming.correct + (choice === namingTarget ? 1 : 0),
                      })
                    }
                  >
                    {inline(diagram.points[choice].label)}
                  </button>
                ))}
              </div>
              {naming.picked !== null && (
                <button
                  className="primary"
                  onClick={() => setNaming({ ...naming, step: naming.step + 1, picked: null })}
                >
                  {naming.step + 1 === diagram.points.length ? "See score" : "Next"}
                </button>
              )}
            </>
          )}
        </div>
      )}
      <div className="labelled-diagram-canvas">
        <img src={image} alt={caption} loading="lazy" />
        {diagram.points.map((point, index) => {
          const state = naming
            ? index === namingTarget
              ? "active"
              : "hidden"
            : test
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
                naming || (test && state !== "done")
                  ? `Marker ${index + 1}`
                  : `${index + 1}: ${point.label}`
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
              {naming || (test && !test.done.includes(index)) ? (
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
