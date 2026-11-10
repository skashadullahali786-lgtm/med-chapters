"use client";

import { forwardRef, useImperativeHandle, useLayoutEffect, useRef, type ReactNode } from "react";
import { ArrowDown, ArrowUp, Trash2 } from "lucide-react";
import { isCallout, calloutLabels, type Block } from "@/lib/blocks";
import {
  editableBlockHtml,
  editableInlineHtml,
  editableText,
  citationHtml,
} from "@/lib/document-editing";

type FieldProps = {
  value: string;
  html: string;
  kind: Block["kind"];
  label: string;
  disabled: boolean;
  className?: string;
  onChange: (value: string) => void;
  onSelect: () => void;
};
function EditableField({
  value,
  html,
  kind,
  label,
  disabled,
  className = "",
  onChange,
  onSelect,
}: FieldProps) {
  const ref = useRef<HTMLDivElement>(null);
  const emitted = useRef<string | null>(null);
  useLayoutEffect(() => {
    if (ref.current && value !== emitted.current) {
      ref.current.innerHTML = html;
      emitted.current = value;
    }
  }, [value, html]);
  function change() {
    if (!ref.current) return;
    const next = editableText(ref.current, kind);
    emitted.current = next;
    onChange(next);
    onSelect();
  }
  return (
    <div
      ref={ref}
      className={"document-editable " + className}
      contentEditable={!disabled}
      suppressContentEditableWarning
      role="textbox"
      aria-label={label}
      aria-multiline="true"
      aria-disabled={disabled}
      onInput={change}
      onFocus={onSelect}
      onBlur={onSelect}
      onKeyUp={onSelect}
      onMouseUp={onSelect}
      onClick={(event) => {
        if ((event.target as HTMLElement).closest("a")) event.preventDefault();
      }}
      onPaste={(event) => {
        event.preventDefault();
        const text = event.clipboardData.getData("text/plain");
        document.execCommand("insertText", false, text);
        change();
      }}
      onKeyDown={(event) => {
        if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === "b") {
          event.preventDefault();
          document.execCommand("bold");
          change();
        }
        if (
          event.key === "Tab" &&
          (kind === "list" || kind === "ordered" || kind === "tree" || kind === "algorithm")
        ) {
          event.preventDefault();
          document.execCommand(event.shiftKey ? "outdent" : "indent");
          change();
        }
      }}
    />
  );
}
export type DocumentEditorHandle = { bold: () => boolean; cite: (number: number) => boolean };
type Props = {
  blocks: Block[];
  disabled: boolean;
  onChange: (blocks: Block[]) => void;
  onActive: (id: string) => void;
  media: (block: Block) => ReactNode;
};
const DocumentEditor = forwardRef<DocumentEditorHandle, Props>(function DocumentEditor(
  { blocks, disabled, onChange, onActive, media },
  handle,
) {
  const root = useRef<HTMLDivElement>(null);
  const range = useRef<Range | null>(null);
  const field = useRef<HTMLElement | null>(null);
  function remember(id: string) {
    onActive(id);
    const selection = window.getSelection();
    if (!selection?.rangeCount) return;
    const selected = selection.getRangeAt(0);
    const start = (
      selected.startContainer.nodeType === 1
        ? selected.startContainer
        : selected.startContainer.parentElement
    ) as HTMLElement | null;
    const end = (
      selected.endContainer.nodeType === 1
        ? selected.endContainer
        : selected.endContainer.parentElement
    ) as HTMLElement | null;
    const editing = start?.closest<HTMLElement>('[contenteditable="true"]');
    if (
      editing &&
      root.current?.contains(editing) &&
      editing === end?.closest('[contenteditable="true"]')
    ) {
      range.current = selected.cloneRange();
      field.current = editing;
    }
  }
  function command(name: string, value?: string) {
    const live = window.getSelection();
    if (live?.rangeCount) {
      const selected = live.getRangeAt(0);
      const start =
        selected.startContainer.nodeType === 1
          ? (selected.startContainer as HTMLElement)
          : selected.startContainer.parentElement;
      const end =
        selected.endContainer.nodeType === 1
          ? (selected.endContainer as HTMLElement)
          : selected.endContainer.parentElement;
      const editing = start?.closest<HTMLElement>('[contenteditable="true"]');
      if (
        editing &&
        root.current?.contains(editing) &&
        editing === end?.closest('[contenteditable="true"]')
      ) {
        range.current = selected.cloneRange();
        field.current = editing;
      }
    }
    if (disabled || !range.current || !field.current?.isConnected) return false;
    field.current.focus();
    const selection = window.getSelection();
    selection?.removeAllRanges();
    selection?.addRange(range.current);
    document.execCommand(name, false, value);
    field.current.dispatchEvent(new Event("input", { bubbles: true }));
    return true;
  }
  useImperativeHandle(handle, () => ({
    bold: () => command("bold"),
    cite: (number) => command("insertHTML", citationHtml(number)),
  }));
  const update = (id: string, text: string) =>
    onChange(blocks.map((block) => (block.id === id ? { ...block, text } : block)));
  const setLevel = (id: string, level: number) =>
    onChange(blocks.map((item) => (item.id === id ? { ...item, level } : item)));
  const remove = (id: string) => onChange(blocks.filter((item) => item.id !== id));
  const move = (index: number, offset: number) => {
    const next = [...blocks];
    [next[index], next[index + offset]] = [next[index + offset], next[index]];
    onChange(next);
  };
  return (
    <div
      className="document-canvas reading compact_high_yield"
      ref={root}
      aria-label="Editable article"
    >
      {blocks.map((block, index) => {
        const select = () => remember(block.id);
        const fieldFor = (
          value: string,
          html: string,
          label: string,
          kind: Block["kind"] = block.kind,
          onChange?: (text: string) => void,
        ) => (
          <EditableField
            value={value}
            html={html}
            kind={kind}
            label={label}
            disabled={disabled}
            onChange={onChange ?? ((text) => update(block.id, text))}
            onSelect={select}
          />
        );
        return (
          <section
            className={"document-block document-block-" + block.kind}
            data-block-id={block.id}
            key={block.id}
            onFocus={() => onActive(block.id)}
          >
            <div
              className="document-block-tools"
              role="group"
              aria-label={`Block ${index + 1} controls`}
            >
              <button
                type="button"
                className="icon-button"
                aria-label={`Move block ${index + 1} up`}
                disabled={disabled || index === 0}
                onClick={() => move(index, -1)}
              >
                <ArrowUp size={14} />
              </button>
              <button
                type="button"
                className="icon-button"
                aria-label={`Move block ${index + 1} down`}
                disabled={disabled || index === blocks.length - 1}
                onClick={() => move(index, 1)}
              >
                <ArrowDown size={14} />
              </button>
              <button
                type="button"
                className="icon-button"
                aria-label={`Remove block ${index + 1}`}
                disabled={disabled}
                onClick={() => remove(block.id)}
              >
                <Trash2 size={14} />
              </button>
            </div>
            {block.kind === "image" || block.kind === "diagram" ? (
              media(block)
            ) : block.kind === "table" ? (
              <>
                <div className="table-scroll">
                  <table>
                    <tbody>
                      {block.text.split("\n").map((row, rowIndex) => (
                        <tr key={rowIndex}>
                          {row.split("\t").map((cell, columnIndex) => {
                            const Cell = rowIndex === 0 ? "th" : "td";
                            return (
                              <Cell key={columnIndex}>
                                {fieldFor(
                                  cell,
                                  editableInlineHtml(cell),
                                  `Table ${index + 1} row ${rowIndex + 1} column ${columnIndex + 1}`,
                                  "paragraph",
                                  (text) => {
                                    const rows = block.text
                                      .split("\n")
                                      .map((row) => row.split("\t"));
                                    rows[rowIndex][columnIndex] = text.replace(/\n/g, " ");
                                    update(block.id, rows.map((row) => row.join("\t")).join("\n"));
                                  },
                                )}
                              </Cell>
                            );
                          })}
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
                <div className="document-table-tools">
                  <button
                    type="button"
                    className="text-button"
                    disabled={disabled}
                    onClick={() =>
                      update(
                        block.id,
                        block.text +
                          "\n" +
                          Array(block.text.split("\n")[0].split("\t").length).fill("").join("\t"),
                      )
                    }
                  >
                    Add row
                  </button>
                  <button
                    type="button"
                    className="text-button"
                    disabled={disabled}
                    onClick={() =>
                      update(
                        block.id,
                        block.text
                          .split("\n")
                          .map((row) => row + "\t")
                          .join("\n"),
                      )
                    }
                  >
                    Add column
                  </button>
                </div>
              </>
            ) : isCallout(block.kind) ? (
              <aside className={"note-callout note-callout-" + block.kind}>
                <strong>{calloutLabels[block.kind]}</strong>
                {fieldFor(
                  block.text,
                  editableBlockHtml(block),
                  `${calloutLabels[block.kind]} ${index + 1}`,
                )}
              </aside>
            ) : block.kind === "heading" ? (
              <div className={"document-heading level-" + (block.level ?? 2)}>
                {fieldFor(block.text, editableBlockHtml(block), `Heading ${index + 1}`)}
                <select
                  aria-label={`Heading ${index + 1} level`}
                  value={block.level || 2}
                  disabled={disabled}
                  onChange={(event) => setLevel(block.id, Number(event.target.value))}
                >
                  <option value={2}>H2</option>
                  <option value={3}>H3</option>
                </select>
              </div>
            ) : (
              fieldFor(
                block.text,
                editableBlockHtml(block),
                `${
                  block.kind === "paragraph"
                    ? "Text"
                    : block.kind === "flow"
                      ? "Flowchart"
                      : block.kind === "tree"
                        ? "Classification tree"
                        : block.kind === "case"
                          ? "Clinical case"
                          : block.kind === "algorithm"
                            ? "Clickable algorithm"
                            : "List"
                } ${index + 1}`,
              )
            )}
          </section>
        );
      })}
    </div>
  );
});
export default DocumentEditor;
