"use client";

import { useState } from "react";
import { calculatorById } from "@/lib/calculators";

/** One calculator: inputs on top, results as soon as every field is valid. */
export default function CalculatorForm({ id }: { id: string }) {
  const calculator = calculatorById(id);
  const [values, setValues] = useState<Record<string, string>>({});
  if (!calculator) return null;

  const parsed: Record<string, number> = {};
  let problem = "";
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
    parsed[input.id] = value;
  }
  const results = problem ? [] : calculator.compute(parsed);

  return (
    <div className="calc">
      <form className="calc-inputs" onSubmit={(event) => event.preventDefault()}>
        {calculator.inputs.map((input) => (
          <label key={input.id}>
            <span>
              {input.label}
              {input.type === "number" && input.unit ? ` (${input.unit})` : ""}
            </span>
            {input.type === "select" ? (
              <select
                value={values[input.id] ?? ""}
                onChange={(event) => setValues({ ...values, [input.id]: event.target.value })}
              >
                <option value="">Choose…</option>
                {input.options.map((option) => (
                  <option key={option.value} value={option.value}>
                    {option.label}
                  </option>
                ))}
              </select>
            ) : (
              <input
                type={input.type}
                inputMode={input.type === "number" ? "decimal" : undefined}
                {...(input.type === "number"
                  ? { min: input.min, max: input.max, step: input.step ?? "any" }
                  : {})}
                value={values[input.id] ?? ""}
                onChange={(event) => setValues({ ...values, [input.id]: event.target.value })}
              />
            )}
          </label>
        ))}
      </form>
      <div className="calc-results" role="status" aria-live="polite">
        {problem ? (
          <p className="muted">{problem}</p>
        ) : (
          results.map((result) => (
            <div key={result.label}>
              <span>{result.label}</span>
              <strong>{result.value}</strong>
              {result.note && <em>{result.note}</em>}
            </div>
          ))
        )}
      </div>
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
