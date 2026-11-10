"use client";

import { useEffect, useRef, useState } from "react";
import { Check, Minus, Plus, RotateCcw } from "lucide-react";
import { calculatorById, type CalcInput, type CalcResult } from "@/lib/calculators";

/** "9 · Pink all over" → points 9, text "Pink all over". */
function splitOption(label: string) {
  const match = /^(-?\d+)\s·\s(.+)$/.exec(label);
  return match ? { points: match[1], text: match[2] } : { points: "", text: label };
}

/** "24.2 kg/m²" → big "24.2", small "kg/m²". Anything else stays whole. */
function splitValue(value: string) {
  const match = /^(-?[\d.,]+)\s+(.+)$/.exec(value);
  return match ? { big: match[1], small: match[2] } : { big: value, small: "" };
}

const decimals = (step: number) => (String(step).split(".")[1] ?? "").length;

/** One calculator: one step per field, a big result as soon as every field is valid. */
export default function CalculatorForm({ id }: { id: string }) {
  const calculator = calculatorById(id);
  const [values, setValues] = useState<Record<string, string>>({});
  if (!calculator) return null;

  const set = (key: string, value: string) => setValues((old) => ({ ...old, [key]: value }));
  const parsed: Record<string, number> = {};
  let problem = "";
  let answered = 0;
  for (const input of calculator.inputs) {
    const raw = values[input.id] ?? "";
    if (raw === "") {
      problem ||= "Fill in every field to see the result.";
      continue;
    }
    const value = input.type === "date" ? Date.parse(raw + "T00:00:00Z") : Number(raw);
    if (!Number.isFinite(value)) problem ||= `Check ${input.label.toLowerCase()}.`;
    else if (input.type === "number" && (value < input.min || value > input.max))
      problem ||= `${input.label} should be between ${input.min} and ${input.max}${input.unit ? " " + input.unit : ""}.`;
    else answered += 1;
    parsed[input.id] = value;
  }
  const total = calculator.inputs.length;
  const results = problem ? [] : calculator.compute(parsed);
  const [main, ...rest] = results;

  return (
    <div className="calc">
      <div className="calc-meta">
        <span className="calc-kind">{calculator.kind === "score" ? "Score" : "Formula"}</span>
        {calculator.basedOn && <span>Based on {calculator.basedOn}</span>}
      </div>
      <div className="calc-progress" aria-label={`${answered} of ${total} answered`}>
        <span className="calc-dashes" aria-hidden="true">
          {calculator.inputs.map((input, index) => (
            <i key={input.id} className={index < answered ? "done" : ""} />
          ))}
        </span>
        <span>
          {answered}/{total}
        </span>
      </div>
      <form className="calc-inputs" onSubmit={(event) => event.preventDefault()}>
        {calculator.inputs.map((input) => (
          <Field
            key={input.id}
            input={input}
            value={values[input.id] ?? ""}
            onChange={(value) => set(input.id, value)}
          />
        ))}
      </form>
      <div
        className="calc-results"
        data-level={main?.level ?? "none"}
        role="status"
        aria-live="polite"
      >
        {problem || !main ? (
          <p className="muted">{problem}</p>
        ) : (
          <>
            <BigResult result={main} />
            {rest.map((result) => (
              <div className="calc-row" key={result.label} data-level={result.level ?? "none"}>
                <span>{result.label}</span>
                <strong>{result.value}</strong>
                {result.note && <em>{result.note}</em>}
              </div>
            ))}
          </>
        )}
      </div>
      {answered > 0 && (
        <button type="button" className="calc-reset" onClick={() => setValues({})}>
          <RotateCcw size={15} aria-hidden="true" /> Start again
        </button>
      )}
      <details className="calc-formula" open>
        <summary>Formula used</summary>
        <ul>
          {calculator.formula.map((line) => (
            <li key={line}>{line}</li>
          ))}
        </ul>
      </details>
      <p className="calc-caution">
        <strong>For learning, not for patient care.</strong> {calculator.caution}
      </p>
    </div>
  );
}

function BigResult({ result }: { result: CalcResult }) {
  const { big, small } = splitValue(result.value);
  return (
    <div className="calc-big">
      <span>{result.label}</span>
      <strong>
        {big}
        {small && <small> {small}</small>}
      </strong>
      {result.note && <em data-level={result.level ?? "none"}>{result.note}</em>}
    </div>
  );
}

function Field({
  input,
  value,
  onChange,
}: {
  input: CalcInput;
  value: string;
  onChange: (value: string) => void;
}) {
  if (input.type === "select") {
    const options = input.options.map((option) => ({ ...option, ...splitOption(option.label) }));
    const short = options.length <= 3 && options.every((option) => option.text.length <= 14);
    return (
      <fieldset className="calc-field">
        <legend>{input.label}</legend>
        <div className={short ? "calc-options calc-options-row" : "calc-options"} role="radiogroup">
          {options.map((option) => {
            const chosen = value === String(option.value);
            return (
              <button
                type="button"
                role="radio"
                aria-checked={chosen}
                key={option.value}
                className="calc-option"
                onClick={() => onChange(chosen ? "" : String(option.value))}
              >
                {option.points !== "" && <b>{option.points}</b>}
                <span>{option.text}</span>
                <i aria-hidden="true">{chosen && <Check size={12} strokeWidth={3} />}</i>
              </button>
            );
          })}
        </div>
      </fieldset>
    );
  }
  if (input.type === "date")
    return (
      <label className="calc-field">
        <span className="calc-label">{input.label}</span>
        <input type="date" value={value} onChange={(event) => onChange(event.target.value)} />
      </label>
    );
  const step = input.step ?? 1;
  const nudge = (direction: number) => {
    const current = Number(value);
    const start =
      value === "" || !Number.isFinite(current) ? input.min : current + direction * step;
    const next = Math.min(input.max, Math.max(input.min, start));
    onChange(next.toFixed(decimals(step)).replace(/\.0+$/, ""));
  };
  return (
    <div className="calc-field calc-number">
      <label className="calc-label" htmlFor={"calc-" + input.id}>
        {input.label}
      </label>
      <span className="calc-stepper">
        <button type="button" aria-label={`Decrease ${input.label}`} onClick={() => nudge(-1)}>
          <Minus size={16} aria-hidden="true" />
        </button>
        <span className="calc-value">
          <input
            id={"calc-" + input.id}
            type="number"
            inputMode="decimal"
            min={input.min}
            max={input.max}
            step={input.step ?? "any"}
            placeholder="—"
            value={value}
            onChange={(event) => onChange(event.target.value)}
          />
          {input.unit && <small>{input.unit}</small>}
        </span>
        <button type="button" aria-label={`Increase ${input.label}`} onClick={() => nudge(1)}>
          <Plus size={16} aria-hidden="true" />
        </button>
      </span>
      <Ruler
        min={input.min}
        max={input.max}
        step={step}
        label={input.label}
        value={value}
        onChange={onChange}
        onNudge={nudge}
      />
    </div>
  );
}

const TICK = 10; // px between ruler ticks

/** Ruler step: the input step, widened (×1, 2, 5, 10…) so a ruler never has over 1000 ticks. */
function rulerStep(min: number, max: number, step: number) {
  for (let scale = 1; ; scale *= 10)
    for (const factor of [1, 2, 5]) {
      const candidate = step * scale * factor;
      if ((max - min) / candidate <= 1000) return Number(candidate.toPrecision(6));
    }
}

/** A horizontal scale to drag (or swipe) under the value, like a weighing-scale dial. */
function Ruler({
  min,
  max,
  step,
  label,
  value,
  onChange,
  onNudge,
}: {
  min: number;
  max: number;
  step: number;
  label: string;
  value: string;
  onChange: (value: string) => void;
  onNudge: (direction: number) => void;
}) {
  const scroller = useRef<HTMLDivElement>(null);
  const quiet = useRef(false); // true while the page itself moves the ruler
  const drag = useRef<{ x: number; left: number } | null>(null);
  const unit = rulerStep(min, max, step);
  const places = decimals(unit);
  const ticks = Math.round((max - min) / unit);
  const number = Number(value);
  const known = value !== "" && Number.isFinite(number);

  // Move the ruler when the value is typed or stepped.
  useEffect(() => {
    const element = scroller.current;
    if (!element) return;
    const target = (((known ? Math.min(max, Math.max(min, number)) : min) - min) / unit) * TICK;
    if (Math.abs(element.scrollLeft - target) > TICK / 2) {
      quiet.current = true;
      element.scrollLeft = target;
    }
  }, [known, number, min, max, unit]);

  function scrolled() {
    const element = scroller.current;
    if (!element) return;
    if (quiet.current) {
      quiet.current = false;
      return;
    }
    const next = Math.min(max, Math.max(min, min + Math.round(element.scrollLeft / TICK) * unit));
    const text = next.toFixed(places).replace(/\.0+$/, "");
    if (text !== value) onChange(text);
  }

  const labels = [];
  for (let index = 0; index <= ticks; index += 1) {
    const at = min + index * unit;
    if (Math.abs(at / (unit * 10) - Math.round(at / (unit * 10))) < 1e-6)
      labels.push(
        <span key={index} style={{ left: index * TICK }}>
          {Number(at.toFixed(places))}
        </span>,
      );
  }

  return (
    <div
      className="calc-ruler"
      role="slider"
      tabIndex={0}
      aria-label={`${label} scale`}
      aria-valuemin={min}
      aria-valuemax={max}
      aria-valuenow={known ? number : undefined}
      onKeyDown={(event) => {
        if (event.key === "ArrowLeft" || event.key === "ArrowDown") onNudge(-1);
        else if (event.key === "ArrowRight" || event.key === "ArrowUp") onNudge(1);
        else return;
        event.preventDefault();
      }}
    >
      <div
        ref={scroller}
        className="calc-ruler-scroll"
        onScroll={scrolled}
        onPointerDown={(event) => {
          if (event.pointerType !== "mouse" || !scroller.current) return;
          drag.current = { x: event.clientX, left: scroller.current.scrollLeft };
          event.currentTarget.setPointerCapture(event.pointerId);
        }}
        onPointerMove={(event) => {
          if (drag.current && scroller.current)
            scroller.current.scrollLeft = drag.current.left - (event.clientX - drag.current.x);
        }}
        onPointerUp={() => (drag.current = null)}
        onPointerCancel={() => (drag.current = null)}
      >
        <div className="calc-ruler-track" style={{ width: ticks * TICK + 1 }}>
          {labels}
        </div>
      </div>
    </div>
  );
}
