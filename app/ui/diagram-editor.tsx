"use client";

import { useState, type MouseEvent } from "react";
import { Trash2 } from "lucide-react";
import { diagramImage, parseDiagram, serializeDiagram, type Diagram } from "@/lib/diagram";
import FreeImageSearch from "./free-image-search";

/**
 * Editor for a labelled diagram: upload an original or licensed image, then click on it to
 * add a numbered label. Select a label and click the image again to move it.
 */
export default function DiagramEditor({
  text,
  disabled,
  onChange,
  upload,
  notify,
}: {
  text: string;
  disabled: boolean;
  onChange: (text: string) => void;
  upload: (file: File) => Promise<string | undefined>;
  notify: (text: string) => void;
}) {
  const diagram = parseDiagram(text);
  const image = diagramImage(diagram);
  const [permitted, setPermitted] = useState(false);
  const [busy, setBusy] = useState(false);
  const [selected, setSelected] = useState<number | null>(null);
  const save = (next: Diagram) => onChange(serializeDiagram(next));

  function place(event: MouseEvent<HTMLDivElement>) {
    if (disabled) return;
    const box = event.currentTarget.getBoundingClientRect();
    const x = ((event.clientX - box.left) / box.width) * 100;
    const y = ((event.clientY - box.top) / box.height) * 100;
    if (selected !== null && diagram.points[selected]) {
      save({
        ...diagram,
        points: diagram.points.map((point, index) =>
          index === selected ? { ...point, x, y } : point,
        ),
      });
      setSelected(null);
      return;
    }
    if (diagram.points.length >= 40) return;
    save({
      ...diagram,
      points: [...diagram.points, { x, y, label: `Label ${diagram.points.length + 1}` }],
    });
    setSelected(null);
  }

  async function choose(file: File | undefined) {
    if (!file) return;
    setBusy(true);
    try {
      const url = await upload(file);
      if (url) save({ ...diagram, image: url });
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="diagram-editor">
      <div className="form-grid">
        <label>
          Caption
          <input
            key={"caption:" + diagram.caption}
            defaultValue={diagram.caption}
            disabled={disabled}
            onBlur={(event) =>
              event.target.value !== diagram.caption &&
              save({ ...diagram, caption: event.target.value })
            }
          />
        </label>
        <label>
          Source and licence
          <input
            key={"credit:" + diagram.credit}
            defaultValue={diagram.credit}
            disabled={disabled}
            placeholder="e.g. Original illustration"
            onBlur={(event) =>
              event.target.value !== diagram.credit &&
              save({ ...diagram, credit: event.target.value })
            }
          />
        </label>
      </div>
      <label className="checkbox-label">
        <input
          type="checkbox"
          checked={permitted}
          disabled={disabled}
          onChange={(event) => setPermitted(event.target.checked)}
        />
        Original or licensed illustration
      </label>
      <label>
        {image ? "Replace image" : "Diagram image"}
        <input
          type="file"
          accept="image/png,image/jpeg,image/webp"
          disabled={disabled || !permitted || busy}
          onChange={(event) => void choose(event.target.files?.[0])}
        />
      </label>
      {busy && <p role="status">Uploading…</p>}
      <FreeImageSearch
        initialQuery={diagram.caption}
        disabled={disabled}
        notify={notify}
        onPick={(image) =>
          save({
            ...diagram,
            image: image.url,
            credit: image.credit,
            caption: diagram.caption || image.caption,
          })
        }
      />
      {image && (
        <>
          <p className="field-hint">
            {selected === null
              ? "Click the image to add a label."
              : `Click the image to move label ${selected + 1}.`}
          </p>
          <div className="labelled-diagram-canvas editing" onClick={place} role="presentation">
            <img src={image} alt={diagram.caption || "Diagram"} />
            {diagram.points.map((point, index) => (
              <span
                key={index}
                className={"diagram-marker" + (selected === index ? " active" : "")}
                style={{ left: point.x + "%", top: point.y + "%" }}
                aria-hidden="true"
              >
                {index + 1}
              </span>
            ))}
          </div>
          <ol className="diagram-editor-labels">
            {diagram.points.map((point, index) => (
              <li key={index}>
                <button
                  type="button"
                  className={"diagram-legend-number" + (selected === index ? " active" : "")}
                  aria-label={`Move label ${index + 1}`}
                  aria-pressed={selected === index}
                  onClick={() => setSelected(selected === index ? null : index)}
                >
                  {index + 1}
                </button>
                <input
                  key={index + ":" + point.label}
                  aria-label={`Label ${index + 1}`}
                  defaultValue={point.label}
                  disabled={disabled}
                  onBlur={(event) =>
                    event.target.value.trim() !== point.label &&
                    save({
                      ...diagram,
                      points: diagram.points.map((item, position) =>
                        position === index ? { ...item, label: event.target.value } : item,
                      ),
                    })
                  }
                />
                <button
                  type="button"
                  className="icon-button"
                  aria-label={`Remove label ${index + 1}`}
                  disabled={disabled}
                  onClick={() => {
                    setSelected(null);
                    save({
                      ...diagram,
                      points: diagram.points.filter((_, position) => position !== index),
                    });
                  }}
                >
                  <Trash2 size={14} />
                </button>
              </li>
            ))}
          </ol>
        </>
      )}
    </div>
  );
}
