"use client";

import { useId, useRef, useState } from "react";
import { Maximize2, X, ZoomIn, ZoomOut } from "lucide-react";

export default function NoteImage({
  source,
  caption,
  credit,
}: {
  source: string;
  caption: string;
  credit?: string;
}) {
  const dialog = useRef<HTMLDialogElement>(null);
  const title = useId();
  const [zoom, setZoom] = useState(1);
  return (
    <figure className="article-image">
      <button
        className="note-image-open"
        aria-label={"Enlarge " + caption}
        onClick={() => {
          // On phones a wide figure starts enlarged; scroll sideways or zoom out to see it whole.
          setZoom(window.innerWidth < 700 ? 2 : 1);
          dialog.current?.showModal();
        }}
      >
        <img src={source} alt={caption} loading="lazy" />
        <Maximize2 size={18} aria-hidden="true" />
      </button>
      <figcaption>
        {caption}
        {credit && <span className="image-credit">{credit}</span>}
      </figcaption>
      <dialog
        className="note-image-dialog"
        ref={dialog}
        aria-labelledby={title}
        onClick={(event) => {
          if (event.target === event.currentTarget) dialog.current?.close();
        }}
      >
        <div className="diagram-dialog-header">
          <h2 id={title} className="note-image-title">
            {caption.length > 60 ? caption.slice(0, 57).trimEnd() + "…" : caption}
          </h2>
          <div className="button-row">
            <button
              className="icon-button"
              aria-label="Zoom out"
              disabled={zoom <= 1}
              onClick={() => setZoom((value) => Math.max(1, value - 0.5))}
            >
              <ZoomOut size={18} />
            </button>
            <button
              className="icon-button"
              aria-label="Zoom in"
              disabled={zoom >= 3}
              onClick={() => setZoom((value) => Math.min(3, value + 0.5))}
            >
              <ZoomIn size={18} />
            </button>
            <button
              className="icon-button"
              aria-label="Close illustration"
              onClick={() => dialog.current?.close()}
            >
              <X size={20} />
            </button>
          </div>
        </div>
        <div className="note-image-canvas">
          <img src={source} alt={caption} style={{ width: `${zoom * 100}%` }} />
        </div>
        {caption.length > 60 && <p className="note-image-caption">{caption}</p>}
      </dialog>
    </figure>
  );
}
