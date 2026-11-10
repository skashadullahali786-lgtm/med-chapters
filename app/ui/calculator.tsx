"use client";

import { useState } from "react";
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
    <label className="calc-field calc-number">
      <span className="calc-label">{input.label}</span>
      <span className="calc-stepper">
        <button type="button" aria-label={`Decrease ${input.label}`} onClick={() => nudge(-1)}>
          <Minus size={16} aria-hidden="true" />
        </button>
        <span className="calc-value">
          <input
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
    </label>
  );
}
