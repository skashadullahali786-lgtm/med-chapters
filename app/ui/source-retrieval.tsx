"use client";

import { useState } from "react";
import {
  retrievalStatuses,
  sourceRetrievalSchema,
  type SourceRetrieval,
} from "@/lib/article-evidence";

export default function SourceRetrievalEditor({
  value,
  onChange,
}: {
  value: SourceRetrieval;
  onChange: (value: SourceRetrieval) => void;
}) {
  const [raw, setRaw] = useState("");
  const [error, setError] = useState("");

  function importRecords() {
    try {
      const records = sourceRetrievalSchema.parse(JSON.parse(raw));
      onChange(sourceRetrievalSchema.parse([...value, ...records]));
      setRaw("");
      setError("");
    } catch (failure) {
      setError(
        failure instanceof SyntaxError
          ? "Enter a valid JSON array."
          : "Check source names, status, sections read, and retrieval gaps. Maximum 30 records.",
      );
    }
  }

  return (
    <details>
      <summary>Source retrieval ({value.length})</summary>
      {value.map((entry, index) => {
        const update = (fields: Partial<SourceRetrieval[number]>) =>
          onChange(
            value.map((item, position) => (position === index ? { ...item, ...fields } : item)),
          );
        return (
          <fieldset key={index} className="structured-fields">
            <legend>Source {index + 1}</legend>
            <div className="form-grid">
              <label>
                File or reference
                <input
                  value={entry.source}
                  maxLength={300}
                  onChange={(event) => update({ source: event.target.value })}
                />
              </label>
              <label>
                Retrieval status
                <select
                  value={entry.status}
                  onChange={(event) => {
                    const status = event.target.value as SourceRetrieval[number]["status"];
                    update(status === "Unavailable" ? { status, locator: "" } : { status });
                  }}
                >
                  {retrievalStatuses.map((status) => (
                    <option key={status}>{status}</option>
                  ))}
                </select>
              </label>
              <label>
                Pages or sections read
                <input
                  value={entry.locator}
                  maxLength={500}
                  disabled={entry.status === "Unavailable"}
                  onChange={(event) => update({ locator: event.target.value })}
                />
              </label>
              <label>
                Retrieval gap
                <input
                  value={entry.gap}
                  maxLength={1000}
                  onChange={(event) => update({ gap: event.target.value })}
                />
              </label>
            </div>
            <button
              className="secondary"
              onClick={() => onChange(value.filter((_, position) => position !== index))}
            >
              Remove source
            </button>
          </fieldset>
        );
      })}
      <button
        className="secondary"
        disabled={value.length >= 30}
        onClick={() =>
          onChange([...value, { source: "", status: "Retrieved", locator: "", gap: "" }])
        }
      >
        Add source
      </button>
      <details>
        <summary>Import retrieval records</summary>
        <label>
          Retrieval JSON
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
          disabled={!raw.trim() || value.length >= 30}
          onClick={importRecords}
        >
          Add records
        </button>
      </details>
    </details>
  );
}
