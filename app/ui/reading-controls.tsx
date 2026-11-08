"use client";

import { Highlighter, Eraser } from "lucide-react";
import { useEffect, useRef, useState, type RefObject } from "react";

type Span = { start: number; end: number };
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

export default function ReadingControls({
  articleRef,
  storageKey,
  notesVisible,
  notify,
}: {
  articleRef: RefObject<HTMLElement | null>;
  storageKey: string;
  notesVisible: boolean;
  notify?: (text: string) => void;
}) {
  const [font, setFont] = useState(0);
  const [supported, setSupported] = useState(false);
  const [highlights, setHighlights] = useState<Span[]>([]);
  const captured = useRef<Span | null>(null);

  useEffect(() => {
    setSupported(typeof Highlight !== "undefined" && !!CSS.highlights);
    try {
      const value = Number(localStorage.getItem(fontKey));
      if (Number.isInteger(value) && value >= fontMin && value <= fontMax) setFont(value);
    } catch {
      /* Storage is optional. */
    }
  }, []);

  useEffect(() => {
    let saved: Span[] = [];
    try {
      const value = JSON.parse(localStorage.getItem(storageKey) ?? "[]");
      if (Array.isArray(value))
        saved = value
          .filter(
            (item) =>
              item &&
              Number.isSafeInteger(item.start) &&
              Number.isSafeInteger(item.end) &&
              item.start >= 0 &&
              item.end > item.start,
          )
          .slice(0, 100);
    } catch {
      /* Storage is optional. */
    }
    captured.current = null;
    setHighlights(saved);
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
    setFont(next);
    try {
      localStorage.setItem(fontKey, String(next));
    } catch {
      /* Storage is optional. */
    }
  }

  function save(next: Span[]) {
    setHighlights(next);
    try {
      localStorage.setItem(storageKey, JSON.stringify(next));
    } catch {
      /* Storage is optional. */
    }
  }

  function toggleHighlight() {
    const root = articleRef.current?.querySelector<HTMLElement>(".article-body");
    const span = (root && selectedSpan(root)) ?? captured.current;
    captured.current = null;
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
