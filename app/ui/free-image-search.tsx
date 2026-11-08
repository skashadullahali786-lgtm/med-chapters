"use client";

import { useState } from "react";
import { ExternalLink, Search } from "lucide-react";
import { message, request } from "@/lib/client";
import type { CommonsImage } from "@/lib/commons";

export type PickedImage = { url: string; credit: string; caption: string };

/**
 * Search Wikimedia Commons for reusable images (public domain, CC0, CC BY, CC BY-SA) and import
 * one into private media with its credit filled in.
 */
export default function FreeImageSearch({
  initialQuery = "",
  disabled = false,
  onPick,
  notify,
}: {
  initialQuery?: string;
  disabled?: boolean;
  onPick: (image: PickedImage) => void;
  notify: (text: string) => void;
}) {
  const [query, setQuery] = useState(initialQuery);
  const [results, setResults] = useState<CommonsImage[] | null>(null);
  const [busy, setBusy] = useState("");

  async function search() {
    if (query.trim().length < 2) return;
    setBusy("search");
    try {
      setResults(
        await request<CommonsImage[]>("/api/commons?q=" + encodeURIComponent(query.trim())),
      );
    } catch (failure) {
      notify(message(failure));
    } finally {
      setBusy("");
    }
  }

  async function choose(image: CommonsImage) {
    setBusy(image.title);
    try {
      const imported = await request<{ url: string; credit: string; caption: string }>(
        "/api/commons",
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ title: image.title }),
        },
      );
      onPick({
        url: imported.url,
        credit: imported.credit,
        caption: imported.caption || image.title.replace(/^File:|\.[a-z]+$/gi, ""),
      });
      notify("Image added with its source and licence.");
    } catch (failure) {
      notify(message(failure));
    } finally {
      setBusy("");
    }
  }

  return (
    <details className="free-image-search">
      <summary>Find a free image (Wikimedia Commons)</summary>
      <p className="field-hint">
        Shows only public-domain, CC0, CC BY and CC BY-SA images. The credit is filled in for you;
        check that the image is accurate before publishing.
      </p>
      <div className="free-image-query">
        <input
          aria-label="Search free images"
          value={query}
          disabled={disabled}
          placeholder="e.g. cavernous sinus"
          onChange={(event) => setQuery(event.target.value)}
          onKeyDown={(event) => {
            if (event.key === "Enter") {
              event.preventDefault();
              void search();
            }
          }}
        />
        <button
          type="button"
          className="secondary"
          disabled={disabled || busy !== "" || query.trim().length < 2}
          onClick={() => void search()}
        >
          <Search size={14} aria-hidden="true" /> {busy === "search" ? "Searching…" : "Search"}
        </button>
      </div>
      {results && results.length === 0 && (
        <p role="status">No reusable images found. Try a broader or English search term.</p>
      )}
      {results && results.length > 0 && (
        <ul className="free-image-results">
          {results.map((image) => (
            <li key={image.title}>
              <img src={image.thumb} alt={image.description || image.title} loading="lazy" />
              <div>
                <strong>{image.title.replace(/^File:/, "")}</strong>
                <span className="free-image-licence">{image.licence}</span>
                <span className="free-image-author">{image.author || "Unknown author"}</span>
                <div className="button-row">
                  <button
                    type="button"
                    className="primary"
                    disabled={disabled || busy !== ""}
                    onClick={() => void choose(image)}
                  >
                    {busy === image.title ? "Adding…" : "Use this image"}
                  </button>
                  <a href={image.page} target="_blank" rel="noopener noreferrer">
                    Source <ExternalLink size={12} aria-hidden="true" />
                  </a>
                </div>
              </div>
            </li>
          ))}
        </ul>
      )}
    </details>
  );
}
