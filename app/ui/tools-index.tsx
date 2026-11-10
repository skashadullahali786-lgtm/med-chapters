"use client";

import { useState } from "react";
import { Search } from "lucide-react";
import { calculatorGroups, calculators } from "@/lib/calculators";

/** Calculator list with a search box and one chip per group. */
export default function ToolsIndex() {
  const [query, setQuery] = useState("");
  const [group, setGroup] = useState<string>("All");
  const words = query.toLowerCase().split(/\s+/).filter(Boolean);
  const shown = calculators.filter(
    (item) =>
      (group === "All" || item.group === group) &&
      words.every((word) =>
        `${item.title} ${item.summary} ${item.group} ${item.kind}`.toLowerCase().includes(word),
      ),
  );
  const groups = calculatorGroups.filter((name) => shown.some((item) => item.group === name));
  return (
    <>
      <label className="tool-search">
        <Search size={17} aria-hidden="true" />
        <input
          type="search"
          placeholder="Search calculators — eGFR, APGAR, MELD…"
          aria-label="Search calculators"
          value={query}
          onChange={(event) => setQuery(event.target.value)}
        />
      </label>
      <div className="tool-chips" role="toolbar" aria-label="Filter by area">
        {["All", ...calculatorGroups].map((name) => (
          <button
            type="button"
            key={name}
            aria-pressed={group === name}
            onClick={() => setGroup(name)}
          >
            {name}
          </button>
        ))}
      </div>
      <p className="tool-count" aria-live="polite">
        {shown.length} {shown.length === 1 ? "calculator" : "calculators"}
      </p>
      {groups.map((name) => (
        <section key={name} className="subject-group">
          <h2>{name}</h2>
          <div className="home-cards">
            {shown
              .filter((item) => item.group === name)
              .map((item) => (
                <a className="home-card tool-card" key={item.id} href={"/tools/" + item.id}>
                  <strong>{item.title}</strong>
                  <span className="home-card-summary">{item.summary}</span>
                  <span className="tool-card-tags">
                    <span>{item.kind === "score" ? "Score" : "Formula"}</span>
                  </span>
                </a>
              ))}
          </div>
        </section>
      ))}
      {shown.length === 0 && <p className="muted">No calculator matches that search.</p>}
    </>
  );
}
