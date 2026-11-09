"use client";

import { useEffect, useState } from "react";
import { Check, ChevronLeft, ChevronRight, Plus, RotateCcw, X } from "lucide-react";
import type { Rating } from "@/lib/learning";
import { Inline } from "./rich-content";

export type DeckCard = { id: string; front: string; back: string; tag?: string };

/** Citation marks like [1] point at a reference list the card does not show. */
const clean = (text: string) => text.replace(/\s*\[\d+(?:\s*[,–-]\s*\d+)*\]/g, "");

const ratings: { id: Rating; label: string }[] = [
  { id: "again", label: "Again" },
  { id: "hard", label: "Hard" },
  { id: "good", label: "Good" },
  { id: "easy", label: "Easy" },
];

/**
 * One card at a time: tap (or Space) flips it to the answer. With `onRate`, the reader rates
 * recall after flipping and moves on; without it, the deck is free browsing with Previous/Next.
 */
export default function FlipDeck({
  cards,
  title,
  onRate,
  onExit,
  onAdd,
  onKnown,
  saved = {},
  busy = false,
}: {
  cards: DeckCard[];
  title?: string;
  onRate?: (card: DeckCard, rating: Rating) => Promise<boolean> | boolean;
  onExit?: () => void;
  /** Save this one card to Revision. */
  onAdd?: (card: DeckCard) => void;
  /** After flipping: did the reader know it? "Didn't know" saves the card for revision. */
  onKnown?: (card: DeckCard, knew: boolean) => void;
  /** Cards already saved to Revision, by id. */
  saved?: Record<string, boolean>;
  busy?: boolean;
}) {
  const [index, setIndex] = useState(0);
  const [flipped, setFlipped] = useState(false);
  const [done, setDone] = useState(false);
  const card = cards[Math.min(index, cards.length - 1)];

  function go(next: number) {
    setFlipped(false);
    if (next >= cards.length) setDone(true);
    else setIndex(Math.max(0, next));
  }

  async function rate(rating: Rating) {
    if (!card || !onRate || busy) return;
    if (await onRate(card, rating)) go(index + 1);
  }

  useEffect(() => {
    function keys(event: KeyboardEvent) {
      const target = event.target as HTMLElement | null;
      if (target?.closest("input, textarea, select, [contenteditable]")) return;
      if (event.key === " " || event.key === "Enter") {
        if (target?.closest("button, a") && !target.closest(".flip-card")) return;
        event.preventDefault();
        setFlipped((value) => !value);
      } else if (event.key === "ArrowRight" && !onRate) go(index + 1);
      else if (event.key === "ArrowLeft" && !onRate) go(index - 1);
    }
    window.addEventListener("keydown", keys);
    return () => window.removeEventListener("keydown", keys);
  });

  if (!cards.length) return null;

  if (done)
    return (
      <div className="flip-deck">
        <div className="flip-done" role="status">
          <strong>Deck complete</strong>
          <span className="muted">
            {cards.length} {cards.length === 1 ? "card" : "cards"} reviewed
          </span>
          <div className="button-row">
            <button
              className="primary"
              onClick={() => {
                setDone(false);
                setIndex(0);
              }}
            >
              <RotateCcw size={15} aria-hidden="true" /> Start again
            </button>
            {onExit && (
              <button className="secondary" onClick={onExit}>
                Done
              </button>
            )}
          </div>
        </div>
      </div>
    );

  const position = Math.min(index, cards.length - 1);
  return (
    <div className="flip-deck">
      <div className={"flip-top" + (onExit ? " has-exit" : "")}>
        {onExit ? (
          <button className="secondary flip-exit" onClick={onExit}>
            <X size={15} aria-hidden="true" /> Exit
          </button>
        ) : (
          <span />
        )}
        <div className="flip-progress">
          {title && <span className="flip-title">{title}</span>}
          <span className="flip-bar" aria-hidden="true">
            <span style={{ width: `${((position + 1) / cards.length) * 100}%` }} />
          </span>
          <span className="flip-count">
            {position + 1} / {cards.length}
          </span>
        </div>
        <span />
      </div>

      {onAdd && (
        <div className="flip-save">
          {saved[card.id] ? (
            <span className="flip-saved">
              <Check size={15} aria-hidden="true" /> In Revision
            </span>
          ) : (
            <button className="text-button" disabled={busy} onClick={() => onAdd(card)}>
              <Plus size={15} aria-hidden="true" /> Add to Revision
            </button>
          )}
        </div>
      )}
      <div className="flip-stack">
        <button
          className={"flip-card" + (flipped ? " flipped" : "")}
          onClick={() => setFlipped(!flipped)}
          aria-label={flipped ? "Show question" : "Reveal answer"}
          aria-live="polite"
        >
          <span className="flip-inner">
            <span className="flip-face flip-front" aria-hidden={flipped}>
              {card.tag && <span className="flip-tag">{card.tag}</span>}
              <span className="flip-text">
                <Inline text={clean(card.front)} references={0} />
              </span>
              <span className="flip-hint">▸ Tap card to reveal answer</span>
            </span>
            <span className="flip-face flip-back" aria-hidden={!flipped}>
              <span className="flip-tag">Answer</span>
              <span className="flip-text">
                <Inline text={clean(card.back)} references={0} />
              </span>
              <span className="flip-hint">▸ Tap to see the question</span>
            </span>
          </span>
        </button>
      </div>

      {onRate ? (
        flipped ? (
          <div className="flip-ratings">
            {ratings.map((item) => (
              <button
                key={item.id}
                className={"flip-rate " + item.id}
                disabled={busy}
                onClick={() => void rate(item.id)}
              >
                {item.label}
              </button>
            ))}
          </div>
        ) : (
          <button className="primary flip-reveal" onClick={() => setFlipped(true)}>
            Reveal answer
          </button>
        )
      ) : (
        <div className="flip-nav">
          <button className="secondary" disabled={position === 0} onClick={() => go(index - 1)}>
            <ChevronLeft size={16} aria-hidden="true" /> Previous
          </button>
          {flipped && onKnown ? (
            <div className="flip-known">
              <button
                className="secondary missed"
                disabled={busy}
                onClick={() => {
                  onKnown(card, false);
                  go(index + 1);
                }}
              >
                <X size={16} aria-hidden="true" /> Didn&apos;t know
              </button>
              <button
                className="primary"
                onClick={() => {
                  onKnown(card, true);
                  go(index + 1);
                }}
              >
                <Check size={16} aria-hidden="true" /> Knew it
              </button>
            </div>
          ) : flipped ? (
            <button className="primary" onClick={() => go(index + 1)}>
              {position + 1 === cards.length ? "Finish" : "Next"}{" "}
              <ChevronRight size={16} aria-hidden="true" />
            </button>
          ) : (
            <button className="primary" onClick={() => setFlipped(true)}>
              Reveal answer
            </button>
          )}
        </div>
      )}
    </div>
  );
}
