import type { Article } from "@/lib/content";
type Reference = Article["references"][number];
export default function ReferenceEditor({
  value,
  onChange,
  onRemove,
}: {
  value: Reference[];
  onChange: (value: Reference[]) => void;
  onRemove: (index: number) => void;
}) {
  function change(index: number, key: keyof Reference, text: string) {
    onChange(
      value.map((item, i) => {
        if (i !== index) return item;
        const next = { ...item, [key]: text };
        if (!text && key !== "title" && key !== "url") delete next[key];
        return next;
      }),
    );
  }
  return (
    <div className="reference-editor">
      {value.map((reference, index) => (
        <fieldset className="reference-form" key={index}>
          <legend>Reference {index + 1}</legend>
          <div className="form-grid">
            <label>
              Title
              <input
                value={reference.title}
                onChange={(event) => change(index, "title", event.target.value)}
              />
            </label>
            <label>
              URL
              <input
                type="url"
                value={reference.url}
                onChange={(event) => change(index, "url", event.target.value)}
              />
            </label>
          </div>
          <details>
            <summary>Publication details</summary>
            <div className="form-grid">
              {(["pmid", "doi", "isbn", "edition", "chapter", "pages"] as const).map((key) => (
                <label key={key}>
                  {key.toUpperCase()}
                  <input
                    value={reference[key] || ""}
                    onChange={(event) => change(index, key, event.target.value)}
                  />
                </label>
              ))}
            </div>
          </details>
          <button type="button" className="text-button" onClick={() => onRemove(index)}>
            Remove reference
          </button>
        </fieldset>
      ))}
      <button
        type="button"
        className="secondary"
        onClick={() => onChange([...value, { title: "", url: "" }])}
      >
        Add reference
      </button>
    </div>
  );
}
