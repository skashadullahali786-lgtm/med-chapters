"use client";

import {
  createContext,
  Fragment,
  useContext,
  useState,
  type MouseEvent,
  type ReactNode,
} from "react";
import Link from "@/app/ui/plain-link";
import { ChevronsDownUp, ChevronsUpDown } from "lucide-react";
import {
  parseBlocks,
  nestedListItems,
  isCallout,
  calloutLabels,
  safeImage,
  safeLink,
  type Block,
  type ListItem,
} from "@/lib/blocks";

import NoteImage from "./note-image";
import LabelledDiagram from "./labelled-diagram";
import { parseCase } from "@/lib/clinical-case";
import AlgorithmPlayer from "./algorithm-player";
import { noteSections } from "@/lib/note-sections";

type Props = {
  collapsible?: boolean;
  explanation?: "high-yield" | "detailed";
  body: string;
  references: number;
  onCite?: (event: MouseEvent<HTMLAnchorElement>, id: string) => void;
  afterBlock?: (block: Block, index: number, blocks: Block[]) => ReactNode;
  /** Extra controls shown in the same compact row as "Collapse sections". */
  tools?: ReactNode;
};
/** Tree lines may be plain or bulleted; two spaces of indentation make a child. */
export function treeItems(text: string): ListItem[] {
  return nestedListItems(text.replace(/^(\s*)[-*+]\s+/gm, "$1"));
}

function renderTree(items: ListItem[], inline: (text: string) => ReactNode, depth = 0): ReactNode {
  return (
    <ul className={depth ? "tree-branch" : "tree-root"}>
      {items.map((item, index) => (
        <li key={index}>
          <span className={"tree-node" + (depth === 0 ? " tree-node-root" : "")}>
            {inline(item.text)}
          </span>
          {item.children.length > 0 && renderTree(item.children, inline, depth + 1)}
        </li>
      ))}
    </ul>
  );
}

/** Published topic titles by slug, for [[slug]] links. Absent in contexts without a library. */
export const TopicTitles = createContext<ReadonlyMap<string, string> | null>(null);

const humanize = (slug: string) => slug.replace(/-/g, " ");

function TopicLink({ slug, label }: { slug: string; label?: string }) {
  const titles = useContext(TopicTitles);
  const title = titles?.get(slug);
  if (!title)
    return (
      <span className="topic-link-pending" title="This topic is not published yet">
        {label || humanize(slug)}
      </span>
    );
  return (
    <Link className="topic-link" href={"/topic/" + slug}>
      {label || title}
    </Link>
  );
}

export function Inline({
  text,
  references,
  onCite,
}: {
  text: string;
  references: number;
  onCite?: Props["onCite"];
}) {
  return (
    <>
      {text
        // Citations sit right after the word they support, so focus mode can hide them cleanly.
        .replace(/[ \t]+(?=\[\d+\](?!\())/g, "")
        .split(
          /(\[\[[a-z0-9-]+(?:\|[^\]\n]{1,80})?\]\]|\*\*[^*]+\*\*|\*[^*]+\*|\[[^\]]+\]\([^)]+\)|\[\d+\])/g,
        )
        .map((part, index) => {
          const topic = /^\[\[([a-z0-9]+(?:-[a-z0-9]+)*)(?:\|([^\]\n]+))?\]\]$/.exec(part);
          if (topic) return <TopicLink key={index} slug={topic[1]} label={topic[2]?.trim()} />;
          const citation = /^\[(\d+)\]$/.exec(part);
          if (citation) {
            const n = Number(citation[1]);
            return n > 0 && n <= references ? (
              <a
                className="inline-citation"
                key={index}
                href={"#reference-" + n}
                aria-label={"Reference " + n}
                onClick={(event) => onCite?.(event, "reference-" + n)}
              >
                {n}
              </a>
            ) : (
              part
            );
          }
          const link = /^\[([^\]]+)\]\(([^)]+)\)$/.exec(part);
          if (link && safeLink(link[2]))
            return (
              <a
                key={index}
                href={link[2]}
                target={link[2].startsWith("https:") ? "_blank" : undefined}
                rel="noopener noreferrer"
              >
                {link[1]}
              </a>
            );
          if (part.startsWith("**") && part.endsWith("**"))
            return (
              <strong key={index}>
                {<Inline text={part.slice(2, -2)} references={references} onCite={onCite} />}
              </strong>
            );
          if (part.startsWith("*") && part.endsWith("*"))
            return (
              <em key={index}>
                {<Inline text={part.slice(1, -1)} references={references} onCite={onCite} />}
              </em>
            );
          return part;
        })}
    </>
  );
}
function renderList(items: ListItem[], tag: "ol" | "ul", inline: (text: string) => ReactNode) {
  const List = tag;
  return (
    <List>
      {items.map((item, index) => (
        <li key={index}>
          {inline(item.text)}
          {item.children.length > 0 && renderList(item.children, tag, inline)}
        </li>
      ))}
    </List>
  );
}

export default function RichContent({
  body,
  references,
  onCite,
  afterBlock,
  collapsible = false,
  explanation = "high-yield",
  tools,
}: Props) {
  const blocks = parseBlocks(body);
  const [closed, setClosed] = useState<string[]>([]);
  const sections = noteSections(blocks);
  const inline = (text: string) => <Inline text={text} references={references} onCite={onCite} />;
  const renderBlock = (block: Block, index: number) => {
    let content: ReactNode;
    if (block.kind === "heading")
      content =
        block.level === 3 ? (
          <h3 data-section id={block.anchor}>
            {inline(block.text)}
          </h3>
        ) : (
          <h2 data-section id={block.anchor}>
            {inline(block.text)}
          </h2>
        );
    else if (block.kind === "list" || block.kind === "ordered")
      content = renderList(
        nestedListItems(block.text),
        block.kind === "ordered" ? "ol" : "ul",
        inline,
      );
    else if (block.kind === "table") {
      const rows = block.text.split("\n").map((row) => row.split("\t"));
      content = (
        <div className="table-scroll" role="region" aria-label="Comparison table" tabIndex={0}>
          <table>
            <thead>
              <tr>
                {rows[0]?.map((cell, i) => (
                  <th scope="col" key={i}>
                    {inline(cell)}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {rows.slice(1).map((row, i) => (
                <tr key={i}>
                  {row.map((cell, j) => (
                    <td key={j}>{inline(cell)}</td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      );
    } else if (block.kind === "image")
      content = safeImage(block.source) ? (
        <NoteImage
          source={block.source!}
          caption={block.caption || "Medical illustration"}
          credit={block.credit}
        />
      ) : (
        <p>{block.caption || "Image unavailable"}</p>
      );
    else if (isCallout(block.kind)) {
      const contents = <RichContent body={block.text} references={references} onCite={onCite} />;
      content =
        block.kind === "detail" ? (
          <details className="note-explanation" open={explanation === "detailed"}>
            <summary className="note-disclosure-label">Detailed explanation</summary>
            {contents}
          </details>
        ) : (
          <aside
            className={"note-callout note-callout-" + block.kind}
            aria-label={calloutLabels[block.kind]}
          >
            <strong>{calloutLabels[block.kind]}</strong>
            {contents}
          </aside>
        );
    } else if (block.kind === "case") {
      const clinical = parseCase(block.text);
      content = (
        <section className="clinical-case" aria-label="Clinical case">
          <strong className="clinical-case-label">Clinical case</strong>
          {clinical.scenario
            .split(/\n{2,}/)
            .filter(Boolean)
            .map((paragraph, i) => (
              <p key={i}>{inline(paragraph)}</p>
            ))}
          {clinical.steps.length > 0 && (
            <ol className="clinical-case-steps">
              {clinical.steps.map((step, i) => (
                <li key={i}>
                  <details>
                    <summary>
                      <span className="clinical-case-question">{inline(step.question)}</span>
                      <span className="clinical-case-reveal">Reveal</span>
                    </summary>
                    <div className="clinical-case-answer">
                      {step.answer
                        ? step.answer.split("\n").map((line, j) => <p key={j}>{inline(line)}</p>)
                        : "No answer provided."}
                    </div>
                  </details>
                </li>
              ))}
            </ol>
          )}
        </section>
      );
    } else if (block.kind === "algorithm")
      content = <AlgorithmPlayer text={block.text} inline={inline} />;
    else if (block.kind === "diagram")
      content = <LabelledDiagram text={block.text} inline={inline} />;
    else if (block.kind === "tree")
      content = (
        <div className="concept-tree" role="figure" aria-label="Classification tree">
          {renderTree(treeItems(block.text), inline)}
        </div>
      );
    else if (block.kind === "flow")
      content = (
        <ol className="flowchart">
          {block.text
            .split("\n")
            .filter(Boolean)
            .map((step, i) => (
              <li key={i}>{inline(step)}</li>
            ))}
        </ol>
      );
    else content = <p>{inline(block.text)}</p>;
    return (
      <Fragment key={block.id}>
        {content}
        {afterBlock?.(block, index, blocks)}
      </Fragment>
    );
  };
  if (!collapsible)
    return <div className="article-body compact_high_yield">{blocks.map(renderBlock)}</div>;
  const allClosed = sections
    .filter((section) => section.heading)
    .every((section) => closed.includes(section.heading!.id));
  return (
    <div className="article-body compact_high_yield">
      {(tools || sections.some((section) => section.heading)) && (
        <div className="note-section-tools">
          {tools}
          {sections.some((section) => section.heading) && (
            <button
              className="text-button collapse-all"
              aria-label={allClosed ? "Expand all sections" : "Collapse all sections"}
              title={allClosed ? "Expand all sections" : "Collapse all sections"}
              onClick={() =>
                setClosed(
                  allClosed
                    ? []
                    : sections.flatMap((section) => (section.heading ? [section.heading.id] : [])),
                )
              }
            >
              {allClosed ? (
                <ChevronsUpDown size={15} aria-hidden="true" />
              ) : (
                <ChevronsDownUp size={15} aria-hidden="true" />
              )}
              <span className="collapse-label">{allClosed ? "Expand all" : "Collapse all"}</span>
            </button>
          )}
        </div>
      )}
      {sections.map((section, position) =>
        section.heading ? (
          <details
            className="note-section"
            key={section.heading.id}
            open={!closed.includes(section.heading.id)}
            onToggle={(event) => {
              const isOpen = event.currentTarget.open;
              const id = section.heading!.id;
              setClosed((current) =>
                isOpen
                  ? current.filter((value) => value !== id)
                  : current.includes(id)
                    ? current
                    : [...current, id],
              );
            }}
          >
            <summary>
              <h2 data-section id={section.heading.anchor}>
                {/^\d+[.)]\s/.test(section.heading.text) ? null : (
                  <span className="note-section-number" aria-hidden="true">
                    {section.number}.{" "}
                  </span>
                )}
                {inline(section.heading.text)}
              </h2>
            </summary>
            <div className="note-section-content">
              {afterBlock?.(section.heading, section.start, blocks)}
              {section.entries.map(({ block, index }) => renderBlock(block, index))}
            </div>
          </details>
        ) : (
          <Fragment key={"intro-" + position}>
            {section.entries.map(({ block, index }) => renderBlock(block, index))}
          </Fragment>
        ),
      )}
    </div>
  );
}
