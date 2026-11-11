"use client";
import { useEffect, useRef, useState } from "react";
import {
  ArrowDown,
  ArrowUp,
  Bold,
  Heading2,
  ImagePlus,
  List,
  Table2,
  Trash2,
  Plus,
} from "lucide-react";
import {
  parseBlocks,
  serializeBlocks,
  safeImage,
  calloutLabels,
  visualLabels,
  type Block,
  type BlockKind,
  type ImageItem,
} from "@/lib/blocks";
import { request, message } from "@/lib/client";
import type { Article } from "@/lib/content";
import DocumentEditor, { type DocumentEditorHandle } from "./document-editor";
import DiagramEditor from "./diagram-editor";
import FreeImageSearch from "./free-image-search";

type Props = {
  value: string;
  onChange: (value: string) => void;
  references: Article["references"];
  notify: (text: string) => void;
  disabled?: boolean;
};
const kinds: Record<BlockKind, string> = {
  paragraph: "Paragraph",
  heading: "Heading",
  list: "Bullet list",
  ordered: "Numbered list",
  table: "Table",
  image: "Image",
  ...visualLabels,
  ...calloutLabels,
};
export default function BlockEditor({
  value,
  onChange,
  references,
  notify,
  disabled = false,
}: Props) {
  const editorRef = useRef<HTMLDivElement>(null);
  const documentApi = useRef<DocumentEditorHandle>(null);
  const [documentView, setDocumentView] = useState(true);
  const [blocks, setBlocks] = useState<Block[]>(() => parseBlocks(value));
  const [source, setSource] = useState(false);
  const [uploading, setUploading] = useState("");
  const [permissions, setPermissions] = useState<Record<string, boolean>>({});
  const last = useRef(value);
  const currentBlocks = useRef(blocks);
  const focused = useRef<{ id: string; start: number; end: number } | null>(null);
  useEffect(() => {
    if (value !== last.current) {
      const next = parseBlocks(value).map((block) => ({ ...block, id: crypto.randomUUID() }));
      currentBlocks.current = next;
      setBlocks(next);
      setPermissions({});
      last.current = value;
    }
  }, [value]);
  function commit(next: Block[]) {
    currentBlocks.current = next;
    setBlocks(next);
    const text = serializeBlocks(next);
    last.current = text;
    onChange(text);
  }
  function update(id: string, patch: Partial<Block>) {
    commit(
      currentBlocks.current.map((block) => (block.id === id ? { ...block, ...patch } : block)),
    );
  }
  function add(kind: BlockKind, initial?: string) {
    const text =
      initial ??
      (kind === "table"
        ? "Column 1\tColumn 2\n\t"
        : kind === "flow"
          ? "Step 1\nStep 2"
          : kind === "tree"
            ? "Main concept\n  Type 1\n    Feature\n  Type 2"
            : kind === "diagram"
              ? "image: \ncaption: "
              : kind === "algorithm"
                ? "? First decision\n  Yes\n    = Outcome and next step [1]\n  No\n    ? Second decision\n      Yes\n        = Outcome\n      No\n        = Outcome"
                : kind === "case"
                  ? "A short patient scenario with the key history, examination and results.\n\n? What is the most likely diagnosis?\n= Answer with reasoning [1]\n\n? What is the next step?\n= Answer with reasoning"
                  : "");
    const id = crypto.randomUUID();
    const active = currentBlocks.current.findIndex((block) => block.id === focused.current?.id);
    const at = active < 0 ? currentBlocks.current.length : active + 1;
    const next = [...currentBlocks.current];
    next.splice(at, 0, { id, kind, text, level: 2 });
    commit(next);
    focused.current = { id, start: 0, end: 0 };
    setSource(false);
    requestAnimationFrame(() => {
      const block = editorRef.current?.querySelector<HTMLElement>('[data-block-id="' + id + '"]');
      const field = block?.querySelector<HTMLElement>(
        '[contenteditable="true"], textarea, input:not(:disabled)',
      );
      field?.focus();
      if (field?.isContentEditable) {
        const range = document.createRange();
        range.selectNodeContents(field.querySelector("li") ?? field);
        range.collapse(false);
        const selection = window.getSelection();
        selection?.removeAllRanges();
        selection?.addRange(range);
      }
      if (initial === "****" && field instanceof HTMLTextAreaElement) {
        field.setSelectionRange(2, 2);
        focused.current = { id, start: 2, end: 2 };
      }
    });
  }
  function boldSelection() {
    if (documentView && !source) {
      if (!documentApi.current?.bold()) notify("Select text in the document to format it.");
      return;
    }
    const target = focused.current;
    const block = currentBlocks.current.find((item) => item.id === target?.id);
    if (!target || !block || ["table", "image", "flow", "tree", "diagram"].includes(block.kind)) {
      add("paragraph", "****");
      return;
    }
    const selected = block.text.slice(target.start, target.end);
    const wrapped =
      block.text.slice(target.start - 2, target.start) === "**" &&
      block.text.slice(target.end, target.end + 2) === "**";
    const start = wrapped ? target.start - 2 : target.start;
    const end = wrapped ? target.end + 2 : target.end;
    const text = wrapped ? selected : "**" + selected + "**";
    update(block.id, { text: block.text.slice(0, start) + text + block.text.slice(end) });
    requestAnimationFrame(() => {
      const field = document.getElementById(block.id);
      if (field instanceof HTMLTextAreaElement) {
        const caret = start + (wrapped ? 0 : 2);
        field.focus();
        field.setSelectionRange(caret, caret + selected.length);
        focused.current = { id: block.id, start: caret, end: caret + selected.length };
      }
    });
  }
  function move(index: number, direction: number) {
    const next = [...blocks];
    [next[index], next[index + direction]] = [next[index + direction], next[index]];
    commit(next);
  }
  function insertReference(number: number) {
    if (documentView && !source && documentApi.current?.cite(number)) return;
    const target = focused.current;
    const block = blocks.find((item) => item.id === target?.id);
    if (block && target && !["table", "image", "flow", "tree", "diagram"].includes(block.kind)) {
      update(block.id, {
        text: block.text.slice(0, target.start) + `[${number}]` + block.text.slice(target.end),
      });
    } else {
      const lastBlock = blocks.at(-1);
      if (lastBlock && lastBlock.kind === "paragraph")
        update(lastBlock.id, { text: lastBlock.text + ` [${number}]` });
      else commit([...blocks, { id: crypto.randomUUID(), kind: "paragraph", text: `[${number}]` }]);
    }
  }
  async function uploadMedia(file: File): Promise<string | undefined> {
    try {
      const form = new FormData();
      form.set("file", file);
      form.set("original", "true");
      const result = await request<{ url: string }>("/api/media", { method: "POST", body: form });
      return result.url;
    } catch (error) {
      notify(message(error));
      return undefined;
    }
  }
  async function upload(id: string, file: File | undefined) {
    if (!file) return;
    setUploading(id);
    try {
      const url = await uploadMedia(file);
      if (url) update(id, { source: url });
    } finally {
      setUploading("");
    }
  }
  /** Extra photos in the same tile: readers swipe through them together. */
  async function addPhotos(block: Block, files: FileList | null) {
    if (!files?.length) return;
    setUploading(block.id + ":more");
    try {
      const added: ImageItem[] = [];
      for (const file of [...files].slice(0, 10)) {
        const url = await uploadMedia(file);
        if (url) added.push({ source: url, caption: "", credit: block.credit || "" });
      }
      const current = currentBlocks.current.find((item) => item.id === block.id);
      if (added.length && current)
        update(block.id, { extra: [...(current.extra ?? []), ...added] });
    } finally {
      setUploading("");
    }
  }
  function setExtra(block: Block, index: number, patch: Partial<ImageItem> | null) {
    const extra = [...(block.extra ?? [])];
    if (patch) extra[index] = { ...extra[index], ...patch };
    else extra.splice(index, 1);
    update(block.id, { extra });
  }
  const morePhotos = (block: Block) =>
    safeImage(block.source) ? (
      <div className="tile-photos">
        <strong>More photos in this tile</strong>
        {(block.extra ?? []).map((item, index) => (
          <div className="tile-photo" key={item.source + index}>
            {safeImage(item.source) && <img src={item.source} alt={item.caption || ""} />}
            <label>
              Caption
              <input
                value={item.caption}
                onChange={(event) => setExtra(block, index, { caption: event.target.value })}
              />
            </label>
            <label>
              Source and licence
              <input
                value={item.credit || ""}
                placeholder="e.g. Original illustration"
                onChange={(event) => setExtra(block, index, { credit: event.target.value })}
              />
            </label>
            <button
              type="button"
              className="secondary"
              disabled={disabled}
              onClick={() => setExtra(block, index, null)}
            >
              Remove photo
            </button>
          </div>
        ))}
        <label>
          Add photos (you can pick several)
          <input
            type="file"
            multiple
            accept="image/png,image/jpeg,image/webp"
            disabled={disabled || !permissions[block.id] || uploading === block.id + ":more"}
            onChange={(event) => {
              void addPhotos(block, event.target.files);
              event.target.value = "";
            }}
          />
        </label>
        {!permissions[block.id] && (
          <small className="muted">Tick “Original or licensed illustration” above to upload.</small>
        )}
        {uploading === block.id + ":more" && <p role="status">Uploading photos…</p>}
        <FreeImageSearch
          initialQuery={block.caption || ""}
          disabled={disabled}
          notify={notify}
          onPick={(image) =>
            update(block.id, {
              extra: [
                ...(block.extra ?? []),
                { source: image.url, caption: image.caption, credit: image.credit },
              ],
            })
          }
        />
      </div>
    ) : null;
  const diagramEditor = (block: Block) => (
    <DiagramEditor
      text={block.text}
      disabled={disabled}
      onChange={(text) => update(block.id, { text })}
      upload={uploadMedia}
      notify={notify}
    />
  );
  return (
    <div className="block-editor" ref={editorRef}>
      <div className="block-toolbar editor-command-bar">
        <div className="segmented">
          <button
            type="button"
            aria-pressed={!source && documentView}
            onClick={() => {
              setSource(false);
              setDocumentView(true);
            }}
          >
            Document
          </button>
          <button
            type="button"
            aria-pressed={!source && !documentView}
            onClick={() => {
              setSource(false);
              setDocumentView(false);
            }}
          >
            Blocks
          </button>
          <button type="button" aria-pressed={source} onClick={() => setSource(true)}>
            Markdown
          </button>
        </div>
        {!source && (
          <div className="editor-commands" role="group" aria-label="Document formatting">
            <button type="button" className="secondary" onClick={() => add("paragraph")}>
              <Plus size={15} />
              Text
            </button>
            <button
              type="button"
              className="secondary"
              onMouseDown={(event) => event.preventDefault()}
              onClick={boldSelection}
            >
              <Bold size={15} />
              Bold
            </button>
            <button type="button" className="secondary" onClick={() => add("heading")}>
              <Heading2 size={15} />
              Heading
            </button>
            <button type="button" className="secondary" onClick={() => add("list")}>
              <List size={15} />
              Bullets
            </button>
            <button type="button" className="secondary" onClick={() => add("image")}>
              <ImagePlus size={15} />
              Photo
            </button>
            <button type="button" className="secondary" onClick={() => add("table")}>
              <Table2 size={15} />
              Table
            </button>
          </div>
        )}
        {!!references.length && (
          <select
            aria-label="Insert reference"
            value=""
            onChange={(event) => insertReference(Number(event.target.value))}
          >
            <option value="" disabled>
              Insert citation
            </option>
            {references.map((reference, index) => (
              <option key={index} value={index + 1}>
                [{index + 1}] {reference.title}
              </option>
            ))}
          </select>
        )}
      </div>
      {source ? (
        <label>
          Notes
          <textarea
            className="body-editor"
            value={value}
            onChange={(event) => onChange(event.target.value)}
          />
        </label>
      ) : documentView ? (
        <>
          <DocumentEditor
            ref={documentApi}
            blocks={blocks}
            disabled={disabled}
            onChange={commit}
            onActive={(id) => {
              if (focused.current?.id !== id) focused.current = { id, start: 0, end: 0 };
            }}
            media={(block) =>
              block.kind === "diagram" ? (
                <figure className="document-photo">{diagramEditor(block)}</figure>
              ) : (
                <figure className="document-photo">
                  {safeImage(block.source) && (
                    <img src={block.source} alt={block.caption || "Illustration"} />
                  )}
                  {block.caption && (
                    <figcaption>
                      {block.caption}
                      {!!block.extra?.length &&
                        ` · +${block.extra.length} more photo${block.extra.length === 1 ? "" : "s"}`}
                    </figcaption>
                  )}
                  <details open={!safeImage(block.source)}>
                    <summary>{safeImage(block.source) ? "Edit photo" : "Add photo"}</summary>
                    <label>
                      Caption
                      <input
                        value={block.caption || ""}
                        onChange={(event) => update(block.id, { caption: event.target.value })}
                      />
                    </label>
                    <label>
                      Source and licence
                      <input
                        value={block.credit || ""}
                        placeholder="e.g. Original illustration"
                        onChange={(event) => update(block.id, { credit: event.target.value })}
                      />
                    </label>
                    <FreeImageSearch
                      initialQuery={block.caption || ""}
                      disabled={disabled}
                      notify={notify}
                      onPick={(image) =>
                        update(block.id, {
                          source: image.url,
                          credit: image.credit,
                          caption: block.caption || image.caption,
                        })
                      }
                    />
                    <label className="checkbox-label">
                      <input
                        type="checkbox"
                        checked={!!permissions[block.id]}
                        onChange={(event) =>
                          setPermissions({ ...permissions, [block.id]: event.target.checked })
                        }
                      />
                      Original or licensed illustration
                    </label>
                    <label>
                      Article image
                      <input
                        type="file"
                        accept="image/png,image/jpeg,image/webp"
                        disabled={disabled || !permissions[block.id] || uploading === block.id}
                        onChange={(event) => void upload(block.id, event.target.files?.[0])}
                      />
                    </label>
                    {uploading === block.id && <p role="status">Uploading…</p>}
                    {morePhotos(block)}
                  </details>
                </figure>
              )
            }
          />
          <details className="structured-fields">
            <summary>More blocks</summary>
            <div className="add-blocks" aria-label="Add content block">
              {(
                [
                  "ordered",
                  "flow",
                  "tree",
                  "diagram",
                  "case",
                  "algorithm",
                  "key",
                  "pearl",
                  "clinical",
                  "trap",
                  "mnemonic",
                  "detail",
                ] as const
              ).map((kind) => (
                <button type="button" className="secondary" key={kind} onClick={() => add(kind)}>
                  <Plus size={14} />
                  {kinds[kind]}
                </button>
              ))}
            </div>
          </details>
        </>
      ) : (
        <div className="visual-blocks">
          {blocks.map((block, index) => (
            <section
              className="visual-block"
              data-block-id={block.id}
              key={block.id}
              onFocus={() => {
                if (focused.current?.id !== block.id)
                  focused.current = { id: block.id, start: 0, end: 0 };
              }}
            >
              <div className="block-controls">
                <strong>{kinds[block.kind]}</strong>
                <div>
                  <button
                    type="button"
                    className="icon-button"
                    aria-label={`Move block ${index + 1} up`}
                    disabled={index === 0}
                    onClick={() => move(index, -1)}
                  >
                    <ArrowUp size={14} />
                  </button>
                  <button
                    type="button"
                    className="icon-button"
                    aria-label={`Move block ${index + 1} down`}
                    disabled={index === blocks.length - 1}
                    onClick={() => move(index, 1)}
                  >
                    <ArrowDown size={14} />
                  </button>
                  <button
                    type="button"
                    className="icon-button"
                    aria-label={`Remove block ${index + 1}`}
                    onClick={() => commit(blocks.filter((item) => item.id !== block.id))}
                  >
                    <Trash2 size={14} />
                  </button>
                </div>
              </div>
              {block.kind === "table" ? (
                <div className="table-block">
                  <div className="table-scroll">
                    <table>
                      <tbody>
                        {block.text.split("\n").map((row, rowIndex) => (
                          <tr key={rowIndex}>
                            {row.split("\t").map((cell, columnIndex) => (
                              <td key={columnIndex}>
                                <input
                                  aria-label={`Table ${index + 1} row ${rowIndex + 1} column ${columnIndex + 1}`}
                                  value={cell}
                                  onChange={(event) => {
                                    const rows = block.text
                                      .split("\n")
                                      .map((item) => item.split("\t"));
                                    rows[rowIndex][columnIndex] = event.target.value;
                                    update(block.id, {
                                      text: rows.map((item) => item.join("\t")).join("\n"),
                                    });
                                  }}
                                />
                              </td>
                            ))}
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                  <div className="button-row">
                    <button
                      type="button"
                      className="secondary"
                      onClick={() =>
                        update(block.id, {
                          text:
                            block.text +
                            "\n" +
                            Array(block.text.split("\n")[0].split("\t").length).fill("").join("\t"),
                        })
                      }
                    >
                      Add row
                    </button>
                    <button
                      type="button"
                      className="secondary"
                      onClick={() =>
                        update(block.id, {
                          text: block.text
                            .split("\n")
                            .map((row) => row + "\t")
                            .join("\n"),
                        })
                      }
                    >
                      Add column
                    </button>
                    <button
                      type="button"
                      className="text-button"
                      disabled={block.text.split("\n").length < 2}
                      onClick={() =>
                        update(block.id, { text: block.text.split("\n").slice(0, -1).join("\n") })
                      }
                    >
                      Remove last row
                    </button>
                    <button
                      type="button"
                      className="text-button"
                      disabled={block.text.split("\n")[0].split("\t").length < 2}
                      onClick={() =>
                        update(block.id, {
                          text: block.text
                            .split("\n")
                            .map((row) => row.split("\t").slice(0, -1).join("\t"))
                            .join("\n"),
                        })
                      }
                    >
                      Remove last column
                    </button>
                  </div>
                </div>
              ) : block.kind === "diagram" ? (
                diagramEditor(block)
              ) : block.kind === "image" ? (
                <div className="image-block">
                  {safeImage(block.source) && <img src={block.source} alt={block.caption || ""} />}
                  <label>
                    Caption
                    <input
                      value={block.caption || ""}
                      onChange={(event) => update(block.id, { caption: event.target.value })}
                    />
                  </label>
                  <label>
                    Source and licence
                    <input
                      value={block.credit || ""}
                      placeholder="e.g. Original illustration"
                      onChange={(event) => update(block.id, { credit: event.target.value })}
                    />
                  </label>
                  <FreeImageSearch
                    initialQuery={block.caption || ""}
                    disabled={disabled}
                    notify={notify}
                    onPick={(image) =>
                      update(block.id, {
                        source: image.url,
                        credit: image.credit,
                        caption: block.caption || image.caption,
                      })
                    }
                  />
                  <label className="checkbox-label">
                    <input
                      type="checkbox"
                      checked={!!permissions[block.id]}
                      onChange={(event) =>
                        setPermissions({ ...permissions, [block.id]: event.target.checked })
                      }
                    />
                    Original or licensed illustration
                  </label>
                  <label>
                    Article image
                    <input
                      type="file"
                      accept="image/png,image/jpeg,image/webp"
                      disabled={!permissions[block.id] || uploading === block.id}
                      onChange={(event) => void upload(block.id, event.target.files?.[0])}
                    />
                  </label>
                  {uploading === block.id && <p role="status">Uploading…</p>}
                  {morePhotos(block)}
                </div>
              ) : block.kind === "flow" ? (
                <div>
                  {block.text.split("\n").map((step, i) => (
                    <label key={i}>
                      Step {i + 1}
                      <input
                        value={step}
                        onChange={(event) => {
                          const steps = block.text.split("\n");
                          steps[i] = event.target.value;
                          update(block.id, { text: steps.join("\n") });
                        }}
                      />
                    </label>
                  ))}
                  <div className="button-row">
                    <button
                      type="button"
                      className="secondary"
                      onClick={() => update(block.id, { text: block.text + "\nNew step" })}
                    >
                      Add step
                    </button>
                    <button
                      type="button"
                      className="text-button"
                      disabled={block.text.split("\n").length < 2}
                      onClick={() =>
                        update(block.id, { text: block.text.split("\n").slice(0, -1).join("\n") })
                      }
                    >
                      Remove last step
                    </button>
                  </div>
                </div>
              ) : (
                <>
                  {block.kind === "heading" && (
                    <label className="heading-level">
                      Level
                      <select
                        value={block.level || 2}
                        onChange={(event) =>
                          update(block.id, { level: Number(event.target.value) })
                        }
                      >
                        <option value={2}>Heading</option>
                        <option value={3}>Subheading</option>
                      </select>
                    </label>
                  )}
                  <label className="sr-only" htmlFor={block.id}>
                    {kinds[block.kind]} {index + 1}
                  </label>
                  <textarea
                    id={block.id}
                    className={block.kind === "heading" ? "heading-input" : ""}
                    value={block.text}
                    onChange={(event) => update(block.id, { text: event.target.value })}
                    onKeyDown={(event) => {
                      if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === "b") {
                        event.preventDefault();
                        const field = event.currentTarget;
                        focused.current = {
                          id: block.id,
                          start: field.selectionStart,
                          end: field.selectionEnd,
                        };
                        boldSelection();
                      }
                    }}
                    onSelect={(event) => {
                      const element = event.currentTarget;
                      focused.current = {
                        id: block.id,
                        start: element.selectionStart,
                        end: element.selectionEnd,
                      };
                    }}
                  />
                </>
              )}
            </section>
          ))}
          <details className="structured-fields">
            <summary>More blocks</summary>
            <div className="add-blocks" aria-label="Add content block">
              {(
                [
                  "ordered",
                  "flow",
                  "tree",
                  "diagram",
                  "case",
                  "algorithm",
                  "key",
                  "pearl",
                  "clinical",
                  "trap",
                  "mnemonic",
                  "detail",
                ] as const
              ).map((kind) => (
                <button type="button" className="secondary" key={kind} onClick={() => add(kind)}>
                  <Plus size={14} />
                  {kinds[kind]}
                </button>
              ))}
            </div>
          </details>
        </div>
      )}
    </div>
  );
}
