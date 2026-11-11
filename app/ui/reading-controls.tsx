"use client";

import { Highlighter, Eraser, StickyNote } from "lucide-react";
import { useEffect, useMemo, useRef, useState, type RefObject } from "react";
import { useHydrated, useStoredValue, writeStoredValue } from "@/lib/client-state";

type Span = { start: number; end: number; text?: string; note?: string; at?: string };
const fontKey = "med-chapters:reader-font";
const markName = "med-chapters-notes";
const fontMin = -2;
const fontMax = 8;

function noteTextNodes(root: HTMLElement) {
  const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT, {
    acceptNode(node) {
      return node.parentElement?.closest(
        ".diagram-figure, .recall, .note-section-number, .note-disclosure-label, .note-section-tools, .note-image-dialog, svg, .sr-only",
      )
        ? NodeFilter.FILTER_REJECT
        : NodeFilter.FILTER_ACCEPT;
    },
  });
  const nodes: Text[] = [];
  while (walker.nextNode()) nodes.push(walker.currentNode as Text);
  return nodes;
}

function selectedSpan(root: HTMLElement): Span | null {
  const selection = window.getSelection();
  if (!selection || selection.isCollapsed || !selection.rangeCount) return null;
  const range = selection.getRangeAt(0);
  if (!root.contains(range.startContainer) || !root.contains(range.endContainer)) return null;
  let offset = 0;
  let start: number | undefined;
  let end = 0;
  for (const node of noteTextNodes(root)) {
    if (range.intersectsNode(node)) {
      start ??= offset + (range.startContainer === node ? range.startOffset : 0);
      end = offset + (range.endContainer === node ? range.endOffset : node.length);
    }
    offset += node.length;
  }
  return start !== undefined && end > start ? { start, end } : null;
}

/** The chapter text between two offsets, as the reader saw it (for My notes). */
function spanText(root: HTMLElement, span: Span) {
  return noteTextNodes(root)
    .map((node) => node.data)
    .join("")
    .slice(span.start, span.end)
    .replace(/\s+/g, " ")
    .trim()
    .slice(0, 600);
}

function highlightRanges(root: HTMLElement, spans: Span[]) {
  const nodes = noteTextNodes(root);
  return spans.flatMap(({ start, end }) => {
    let offset = 0;
    const range = document.createRange();
    let started = false;
    for (const node of nodes) {
      const next = offset + node.length;
      if (!started && start < next) {
        range.setStart(node, start - offset);
        started = true;
      }
      if (started && end <= next) {
        range.setEnd(node, end - offset);
        return [range];
      }
      offset = next;
    }
    return [];
  });
}

function parseFont(stored: string | null) {
  const value = Number(stored);
  return Number.isInteger(value) && value >= fontMin && value <= fontMax ? value : 0;
}

function parseSpans(stored: string | null): Span[] {
  try {
    const value = JSON.parse(stored ?? "[]");
    if (!Array.isArray(value)) return [];
    return value
      .filter(
        (item) =>
          item &&
          Number.isSafeInteger(item.start) &&
          Number.isSafeInteger(item.end) &&
          item.start >= 0 &&
          item.end > item.start,
      )
      .map((item) => ({
        start: item.start,
        end: item.end,
        ...(typeof item.text === "string" ? { text: item.text.slice(0, 600) } : {}),
        ...(typeof item.note === "string" ? { note: item.note.slice(0, 2000) } : {}),
        ...(typeof item.at === "string" ? { at: item.at } : {}),
      }))
      .slice(0, 100);
  } catch {
    return [];
  }
}

export default function ReadingControls({
  articleRef,
  storageKey,
  notesVisible,
  notify,
  chapter,
}: {
  articleRef: RefObject<HTMLElement | null>;
  storageKey: string;
  notesVisible: boolean;
  notify?: (text: string) => void;
  /** When signed in: highlights and notes are also saved to the account (My notes). */
  chapter?: { slug: string; title: string; version: number };
}) {
  const hydrated = useHydrated();
  const supported = hydrated && typeof Highlight !== "undefined" && !!CSS.highlights;
  const font = parseFont(useStoredValue(fontKey));
  const storedHighlights = useStoredValue(storageKey);
  const highlights = useMemo(() => parseSpans(storedHighlights), [storedHighlights]);
  const captured = useRef<Span | null>(null);
  const [draft, setDraft] = useState<{ span: Span; note: string } | null>(null);

  // Signed in: bring this chapter's saved highlights from the account if this browser has none.
  useEffect(() => {
    if (!chapter || !hydrated) return;
    if (parseSpans(storedHighlights).length) return;
    fetch("/api/notes?slug=" + encodeURIComponent(chapter.slug))
      .then((response) =>
        response.ok
          ? (response.json() as Promise<{ version: number; items: Span[] } | null>)
          : null,
      )
      .then((saved) => {
        if (saved?.items?.length && saved.version === chapter.version)
          writeStoredValue(storageKey, JSON.stringify(saved.items));
      })
      .catch(() => undefined);
    // Once per chapter.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [chapter?.slug, chapter?.version, hydrated]);

  useEffect(() => {
    captured.current = null;
  }, [storageKey]);

  useEffect(() => {
    articleRef.current?.style.setProperty("--reader-text-step", font + "px");
  }, [articleRef, font]);

  useEffect(() => {
    if (!supported || !notesVisible) return;
    const root = articleRef.current?.querySelector<HTMLElement>(".article-body");
    if (!root) return;
    CSS.highlights.set(markName, new Highlight(...highlightRanges(root, highlights)));
    return () => {
      CSS.highlights.delete(markName);
    };
  }, [articleRef, highlights, notesVisible, storageKey, supported]);

  function resize(change: number) {
    const next = Math.min(fontMax, Math.max(fontMin, font + change));
    writeStoredValue(fontKey, String(next));
  }

  function save(next: Span[]) {
    writeStoredValue(storageKey, JSON.stringify(next));
    if (chapter)
      void fetch("/api/notes", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          ...chapter,
          items: next.map((item) => ({ ...item, text: item.text ?? "" })),
        }),
      }).catch(() => undefined);
  }

  function currentSpan() {
    const root = articleRef.current?.querySelector<HTMLElement>(".article-body");
    const span = (root && selectedSpan(root)) ?? captured.current;
    captured.current = null;
    return root && span
      ? { ...span, text: spanText(root, span), at: new Date().toISOString() }
      : null;
  }

  function startNote() {
    const span = currentSpan();
    if (!span) {
      notify?.("Select text in the notes, then tap the note button.");
      return;
    }
    const existing = highlights.find((item) => item.start === span.start && item.end === span.end);
    setDraft({ span, note: existing?.note ?? "" });
    window.getSelection()?.removeAllRanges();
  }

  function saveNote() {
    if (!draft) return;
    const others = highlights.filter(
      (item) => item.end <= draft.span.start || item.start >= draft.span.end,
    );
    if (others.length >= 100) {
      notify?.("Remove a highlight before adding another.");
      return;
    }
    save([...others, { ...draft.span, note: draft.note.trim() || undefined }]);
    setDraft(null);
    notify?.(chapter ? "Note saved to My notes." : "Note saved on this device.");
  }

  function toggleHighlight() {
    const span = currentSpan();
    if (!span) {
      notify?.("Select text in the notes to highlight it.");
      return;
    }
    const remaining = highlights.filter((item) => item.end <= span.start || item.start >= span.end);
    if (remaining.length !== highlights.length) save(remaining);
    else if (highlights.length < 100) save([...highlights, span]);
    else {
      notify?.("Remove a highlight before adding another.");
      return;
    }
    window.getSelection()?.removeAllRanges();
  }

  return (
    <div className="reading-controls" role="group" aria-label="Reading controls">
      <button
        className="icon-button"
        title="Decrease text size"
        aria-label="Decrease text size"
        disabled={font <= fontMin}
        onClick={() => resize(-2)}
      >
        A−
      </button>
      <button
        className="icon-button"
        title="Increase text size"
        aria-label="Increase text size"
        disabled={font >= fontMax}
        onClick={() => resize(2)}
      >
        A+
      </button>
      {supported && notesVisible && (
        <button
          className="icon-button"
          title="Highlight selection"
          aria-label="Highlight"
          onPointerDown={() => {
            const root = articleRef.current?.querySelector<HTMLElement>(".article-body");
            captured.current = root ? selectedSpan(root) : null;
          }}
          onClick={toggleHighlight}
        >
          <Highlighter size={18} aria-hidden="true" />
        </button>
      )}
      {supported && notesVisible && (
        <button
          className="icon-button"
          title="Add a note to the selection"
          aria-label="Add note"
          onPointerDown={() => {
            const root = articleRef.current?.querySelector<HTMLElement>(".article-body");
            captured.current = root ? selectedSpan(root) : null;
          }}
          onClick={startNote}
        >
          <StickyNote size={18} aria-hidden="true" />
        </button>
      )}
      {draft && (
        <form
          className="note-draft"
          onSubmit={(event) => {
            event.preventDefault();
            saveNote();
          }}
        >
          <blockquote>{draft.span.text}</blockquote>
          <textarea
            autoFocus
            rows={3}
            maxLength={2000}
            placeholder="Your note (optional)"
            value={draft.note}
            onChange={(event) => setDraft({ ...draft, note: event.target.value })}
          />
          <div>
            <button type="button" className="secondary" onClick={() => setDraft(null)}>
              Cancel
            </button>
            <button className="primary">Save note</button>
          </div>
        </form>
      )}
      {supported && notesVisible && highlights.length > 0 && (
        <button
          className="icon-button"
          title="Clear highlights"
          aria-label="Clear highlights"
          onClick={() => save([])}
        >
          <Eraser size={18} aria-hidden="true" />
        </button>
      )}
    </div>
  );
}
