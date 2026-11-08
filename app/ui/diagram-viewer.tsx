"use client";
import { useId, useRef, useState } from "react";
import { Maximize2, X } from "lucide-react";
import EarDiagram, { landmarks } from "./ear-diagram";
export default function DiagramViewer() {
  const titleId = useId();
  const dialog = useRef<HTMLDialogElement>(null);
  const [labels, setLabels] = useState(true);
  const [active, setActive] = useState(-1);
  const [revealed, setRevealed] = useState(false);
  function controls() {
    return (
      <div className="landmark-controls">
        <div className="section-toolbar">
          <button
            className="secondary"
            aria-pressed={!labels}
            onClick={() => {
              setLabels(!labels);
              setActive(-1);
              setRevealed(false);
            }}
          >
            {labels ? "Hide labels" : "Show labels"}
          </button>
          {!labels && active >= 0 && (
            <button className="secondary" onClick={() => setRevealed(!revealed)}>
              {revealed ? "Hide answer" : "Reveal answer"}
            </button>
          )}
        </div>
        <div className="landmark-buttons" aria-label="Pinna landmarks">
          {landmarks.map((mark, index) => (
            <button
              className="secondary"
              key={mark.name}
              aria-pressed={active === index}
              onClick={() => {
                setActive(index);
                setRevealed(false);
              }}
            >
              {labels ? mark.name : `Marker ${index + 1}`}
            </button>
          ))}
        </div>
        {!labels && revealed && active >= 0 && (
          <p className="landmark-answer" role="status">
            {landmarks[active].name}
          </p>
        )}
      </div>
    );
  }
  return (
    <>
      <figure className="diagram-figure">
        <button
          className="diagram-image"
          aria-label="Enlarge pinna diagram"
          onClick={() => dialog.current?.showModal()}
        >
          <EarDiagram active={active} labels={labels} />
        </button>
        <figcaption>
          <span>Pinna · schematic, not to scale</span>
          <button className="text-button" onClick={() => dialog.current?.showModal()}>
            <Maximize2 size={14} />
            Expand
          </button>
        </figcaption>
        {controls()}
      </figure>
      <dialog
        ref={dialog}
        className="diagram-dialog"
        aria-labelledby={titleId}
        onClick={(event) => {
          if (event.target === event.currentTarget) dialog.current?.close();
        }}
      >
        <div className="diagram-dialog-header">
          <h2 id={titleId}>Pinna</h2>
          <button
            className="icon-button"
            aria-label="Close diagram"
            onClick={() => dialog.current?.close()}
          >
            <X size={20} />
          </button>
        </div>
        <div className="diagram-canvas">
          <EarDiagram active={active} labels={labels} />
        </div>
        {controls()}
      </dialog>
    </>
  );
}
