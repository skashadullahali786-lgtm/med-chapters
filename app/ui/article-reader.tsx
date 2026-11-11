"use client";

import { Fragment, useEffect, useMemo, useRef, useState, type MouseEvent } from "react";
import Link from "@/app/ui/plain-link";
import { useRouter } from "next/navigation";
import {
  ArrowLeft,
  Bookmark,
  Check,
  ChevronRight,
  Download,
  Maximize2,
  MessageSquare,
  MoreHorizontal,
  Minimize2,
  Play,
  Printer,
  ScrollText,
} from "lucide-react";
import { revisionSheetMarkdown } from "@/lib/revision-sheet";
import type { GatedArticle as Article } from "@/lib/gating";
import { hasPremium, type Tier } from "@/lib/plans";
import LockNotice from "./lock-notice";
import FlipDeck from "./flip-deck";
import ShareButtons from "./share-buttons";
import { withoutCitations } from "@/lib/daily";
import { message, post, statusLabel, type StudyProgress, type StudyUpdate } from "@/lib/client";
import DiagramViewer from "./diagram-viewer";
import TopicNavigation, { libraryPath } from "./topic-navigation";
import RichContent, { Inline, TopicTitles } from "./rich-content";
import { topicConnections } from "@/lib/topic-links";
import ReadingControls from "./reading-controls";
import { parseBlocks, rapidRecallPlacement, safeImage, tileImages } from "@/lib/blocks";
import { openPhotoTile, photoTileId } from "./photo-tile";
import { saveReadingPosition } from "@/lib/reading-position";
import { downloadNotes } from "@/lib/offline";
import { useMediaQuery, useStoredValue, writeStoredValue } from "@/lib/client-state";

type Props = {
  article: Article;
  progress?: StudyProgress;
  related: Article[];
  library?: Article[];
  pending: boolean;
  preview?: boolean;
  onBack?: () => void;
  backLabel?: string;
  onProgress: (change: StudyUpdate) => Promise<void>;
  onAttempt?: (answers: Record<number, number>, attempted: number[]) => Promise<void>;
  notify?: (text: string) => void;
  signedIn?: boolean;
  /** Reader plan; previews in the editor omit it and get every tool. */
  tier?: Tier;
  /** Reader's name and email, printed on downloaded copies. */
  owner?: string;
};

const noteViewKey = "med-chapters:note-view";
function parseNoteView(stored: string | null): {
  explanation: "high-yield" | "detailed";
  spacing: "compact" | "comfortable";
} {
  let saved: { explanation?: unknown; spacing?: unknown } = {};
  try {
    saved = JSON.parse(stored ?? "{}") ?? {};
  } catch {
    /* Reading preferences are optional. */
  }
  return {
    explanation: saved.explanation === "detailed" ? "detailed" : "high-yield",
    spacing: saved.spacing === "comfortable" ? "comfortable" : "compact",
  };
}

export default function ArticleReader({
  article,
  progress,
  related,
  library,
  pending,
  preview,
  onBack,
  backLabel = "Back to editor",
  onProgress,
  onAttempt,
  notify,
  signedIn,
  tier = "editor",
  owner = "",
}: Props) {
  const router = useRouter();
  const [answers, setAnswers] = useState<Record<number, number>>({});
  const [retry, setRetry] = useState<number[] | null>(null);
  const [position, setPosition] = useState(0);
  const [direction, setDirection] = useState<"forward" | "backward">("forward");
  const correctionRef = useRef<HTMLDetailsElement>(null);
  const articleRef = useRef<HTMLElement>(null);
  const progressBar = useRef<HTMLSpanElement>(null);
  const questionHeading = useRef<HTMLLegendElement>(null);
  const touchStart = useRef<{ x: number; y: number } | null>(null);
  // Contents start open on wide screens until the reader toggles them.
  const wideScreen = useMediaQuery("(min-width: 951px)");
  const [contentsChoice, setContentsOpen] = useState<boolean | null>(null);
  const contentsOpen = contentsChoice ?? wideScreen;
  const [mode, setMode] = useState<"notes" | "diagram">("notes");
  const [activeSection, setActiveSection] = useState("section-0");
  const outlineNav = useRef<HTMLElement>(null);
  const hasDiagram = article.slug === "external-ear";
  const [focus, setFocus] = useState(false);
  const [sheet, setSheet] = useState(false);
  /** Phones show the main chapter tools; the rest sit behind "More tools". */
  const [moreTools, setMoreTools] = useState(false);
  const [downloadBusy, setDownloadBusy] = useState(false);
  const [report, setReport] = useState("");
  const [reportBusy, setReportBusy] = useState(false);
  const [cardsBusy, setCardsBusy] = useState(false);
  const noteView = parseNoteView(useStoredValue(noteViewKey));
  const explanation = noteView.explanation;
  const spacing = noteView.spacing;
  function notePreference(nextExplanation: typeof explanation, nextSpacing: typeof spacing) {
    writeStoredValue(
      noteViewKey,
      JSON.stringify({ explanation: nextExplanation, spacing: nextSpacing }),
    );
  }

  useEffect(() => {
    // Writes the scroll position straight to the bar; no React state per scroll event.
    let frame = 0;
    const update = () => {
      frame = 0;
      const article = articleRef.current;
      const bar = progressBar.current;
      if (!article || !bar) return;
      const { top, height } = article.getBoundingClientRect();
      const total = Math.max(1, height - window.innerHeight);
      bar.style.transform = `scaleX(${Math.min(1, Math.max(0, -top / total))})`;
    };
    const schedule = () => {
      if (!frame) frame = requestAnimationFrame(update);
    };
    update();
    window.addEventListener("scroll", schedule, { passive: true });
    window.addEventListener("resize", schedule);
    return () => {
      cancelAnimationFrame(frame);
      window.removeEventListener("scroll", schedule);
      window.removeEventListener("resize", schedule);
    };
  }, []);

  function jumpTo(event: MouseEvent<HTMLAnchorElement>, id: string) {
    if (window.matchMedia("(max-width: 950px)").matches) setContentsOpen(false);
    if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
    event.preventDefault();
    setMode("notes");
    setActiveSection(id);
    if (!preview && /^section-\d+$/.test(id))
      saveReadingPosition({ slug: article.slug, section: id, version: article.version });
    requestAnimationFrame(() => {
      const target = document.getElementById(id);
      let ancestor = target?.parentElement;
      while (ancestor) {
        if (ancestor instanceof HTMLDetailsElement) ancestor.open = true;
        ancestor = ancestor.parentElement;
      }
      target?.scrollIntoView();
      window.history.replaceState(null, "", "#" + id);
    });
  }

  const citedText = (text: string) => (
    <Inline text={text} references={article.references.length} onCite={jumpTo} />
  );
  async function download() {
    setDownloadBusy(true);
    try {
      await downloadNotes(
        article,
        document.querySelector<SVGSVGElement>(".reading .diagram-figure svg.ear"),
        owner,
      );
      notify?.("Offline notes downloaded.");
    } catch (error) {
      notify?.(message(error));
    } finally {
      setDownloadBusy(false);
    }
  }
  // Chapter flashcards saved to Revision in this visit, by card index.
  const [savedCards, setSavedCards] = useState<Record<string, boolean>>({});
  async function saveCard(index: string, missed: boolean) {
    if (!signedIn) {
      notify?.("Sign in free to save flashcards to Revision.");
      return;
    }
    if (savedCards[index] && !missed) return;
    setCardsBusy(true);
    try {
      await post<{ count: number }>("/api/study", {
        action: "generate",
        slug: article.slug,
        index: Number(index),
        missed,
      });
      setSavedCards((value) => ({ ...value, [index]: true }));
      notify?.(missed ? "Added to Revision for practice." : "Added to Revision.");
    } catch (error) {
      notify?.(message(error));
    } finally {
      setCardsBusy(false);
    }
  }
  async function generateCards() {
    setCardsBusy(true);
    try {
      const result = await post<{ count: number }>("/api/study", {
        action: "generate",
        slug: article.slug,
      });
      notify?.(
        result.count ? `${result.count} flashcards added.` : "Flashcards are already in your deck.",
      );
    } catch (error) {
      notify?.(message(error));
    } finally {
      setCardsBusy(false);
    }
  }
  async function reportCorrection() {
    setReportBusy(true);
    try {
      await post("/api/corrections", {
        action: "report",
        slug: article.slug,
        message: report.trim(),
      });
      setReport("");
      notify?.(
        tier === "editor"
          ? "Correction added to review queue."
          : "Thank you! Our doctors will check it.",
      );
    } catch (error) {
      notify?.(message(error));
    } finally {
      setReportBusy(false);
    }
  }

  useEffect(() => {
    if (mode !== "notes") return;
    const observer = new IntersectionObserver(
      (entries) => {
        const visible = entries
          .filter((entry) => entry.isIntersecting)
          .sort((a, b) => a.boundingClientRect.top - b.boundingClientRect.top);
        if (!visible[0]) return;
        const section = visible[0].target.id;
        setActiveSection(section);
        if (!preview && /^section-\d+$/.test(section))
          saveReadingPosition({ slug: article.slug, section, version: article.version });
      },
      { rootMargin: "-60px 0px -65% 0px" },
    );
    articleRef.current
      ?.querySelectorAll("[data-section]")
      .forEach((element) => observer.observe(element));
    return () => observer.disconnect();
  }, [article.body, article.slug, article.version, mode, preview]);
  // Arriving from "Found in the notes" (?q=…): mark the searched words in the chapter.
  useEffect(() => {
    const words = (new URLSearchParams(location.search).get("q") ?? "")
      .toLowerCase()
      .split(/\s+/)
      .filter((word) => word.length >= 3)
      .slice(0, 5);
    const root = articleRef.current?.querySelector(".article-body");
    if (!words.length || !root || typeof Highlight === "undefined" || !CSS.highlights) return;
    const ranges: Range[] = [];
    const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);
    while (walker.nextNode() && ranges.length < 200) {
      const node = walker.currentNode as Text;
      const text = node.data.toLowerCase();
      for (const word of words) {
        for (let at = text.indexOf(word); at >= 0; at = text.indexOf(word, at + word.length)) {
          const range = document.createRange();
          range.setStart(node, at);
          range.setEnd(node, at + word.length);
          ranges.push(range);
        }
      }
    }
    CSS.highlights.set("search-hit", new Highlight(...ranges));
    return () => {
      CSS.highlights.delete("search-hit");
    };
  }, [article.body, mode]);

  // Anonymous reading stats for the owner dashboard: a view now, and how far they read on leaving.
  useEffect(() => {
    if (preview) return;
    const send = (body: object) =>
      fetch("/api/reads", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ slug: article.slug, ...body }),
        keepalive: true,
      }).catch(() => undefined);
    void send({});
    let deepest = 0;
    let reported = false;
    const measure = () => {
      const element = articleRef.current;
      if (!element) return;
      const box = element.getBoundingClientRect();
      const seen = Math.min(1, Math.max(0, (window.innerHeight - box.top) / box.height));
      deepest = Math.max(deepest, Math.round(seen * 100));
    };
    const leave = () => {
      if (reported || document.visibilityState !== "hidden") return;
      reported = true;
      measure();
      void send({ depth: deepest });
    };
    window.addEventListener("scroll", measure, { passive: true });
    document.addEventListener("visibilitychange", leave);
    return () => {
      window.removeEventListener("scroll", measure);
      document.removeEventListener("visibilitychange", leave);
    };
  }, [article.slug, preview]);

  // Keep the current section in view inside the Contents list (it scrolls on its own).
  useEffect(() => {
    const nav = outlineNav.current;
    const link = nav?.querySelector<HTMLElement>('[aria-current="location"]');
    if (!nav || !link || nav.scrollHeight <= nav.clientHeight) return;
    const top = link.offsetTop;
    if (top < nav.scrollTop + 8 || top + link.offsetHeight > nav.scrollTop + nav.clientHeight - 8)
      nav.scrollTo({ top: Math.max(0, top - nav.clientHeight / 3), behavior: "smooth" });
  }, [activeSection]);
  const noteBlocks = parseBlocks(article.body);
  // The High-yield/Detailed switch only matters when the chapter has "Detailed explanation" boxes.
  const hasDetail = /^>\s*\[!DETAIL\]\s*$/im.test(article.body);
  const headings = noteBlocks.filter((block) => block.kind === "heading");
  // Every photo in the chapter, for the gallery under Contents.
  const gallery = noteBlocks.flatMap((block) => {
    const images = tileImages(block);
    return images
      .filter((item) => safeImage(item.source))
      .map((item) => ({ ...item, tile: photoTileId(images) }));
  });
  const recallAfter = article.pearls.length > 0 ? rapidRecallPlacement(noteBlocks) : -1;
  const topicTitles = useMemo(
    () => new Map((library ?? []).map((item) => [item.slug, item.title])),
    [library],
  );
  const connections = useMemo(() => topicConnections(article, library ?? []), [article, library]);
  const connected = new Set(
    [...connections.buildsOn, ...connections.leadsTo, ...connections.mentionedIn].map(
      (item) => item.slug,
    ),
  );
  const otherRelated = related.filter((topic) => !connected.has(topic.slug));
  const sectionCount = headings.filter((block) => (block.level ?? 2) <= 2).length;
  // ~200 words per minute for dense notes, including recall points.
  const readingMinutes = Math.max(
    1,
    Math.round(
      [article.body, ...article.pearls].join(" ").split(/\s+/).filter(Boolean).length / 200,
    ),
  );
  // Authored flashcards are saved one at a time from the deck; the bulk button covers recall points.
  const flashcardCount = article.flashcards?.length
    ? 0
    : article.pearls.filter((pearl) => pearl.trim()).length;
  const addFlashcards = signedIn &&
    !preview &&
    article.status === "published" &&
    flashcardCount > 0 && (
      <button className="secondary" disabled={cardsBusy} onClick={() => void generateCards()}>
        Add {flashcardCount} {flashcardCount === 1 ? "flashcard" : "flashcards"} to Revision
      </button>
    );
  const recall = article.pearls.length > 0 && (
    <section
      className="recall"
      id="recall"
      data-section={recallAfter < 0 ? true : undefined}
      aria-label={recallAfter >= 0 ? "Rapid recall facts" : undefined}
    >
      {recallAfter < 0 && <h2>Rapid recall</h2>}
      <ul>
        {article.pearls.map((pearl, index) => (
          <li key={index}>{citedText(pearl)}</li>
        ))}
      </ul>
      {addFlashcards}
    </section>
  );
  const currentQuestions = retry || article.mcqs.map((_, index) => index);
  const correctCount = article.mcqs.filter(
    (question, index) => answers[index] === question.answer,
  ).length;

  function moveQuestion(step: number) {
    const next = position + step;
    if (next < 0 || next >= currentQuestions.length) return;
    setDirection(step > 0 ? "forward" : "backward");
    setPosition(next);
    requestAnimationFrame(() => questionHeading.current?.focus({ preventScroll: true }));
  }

  // Every question in the current round has an answer: show the score.
  const complete =
    currentQuestions.length > 0 && currentQuestions.every((index) => answers[index] !== undefined);

  /** Answers are final once chosen: the answer and explanation appear straight away. */
  function choose(index: number, option: number) {
    if (answers[index] !== undefined) return;
    const next = { ...answers, [index]: option };
    setAnswers(next);
    if (preview) return;
    const done = currentQuestions.every((item) => next[item] !== undefined);
    // Record this answer; the last one of a round carries all answers so the score is saved.
    if (onAttempt) void onAttempt(done ? next : { [index]: option }, [index]);
    else if (done) {
      const correct = article.mcqs.filter((question, item) => next[item] === question.answer);
      void onProgress({ score: Math.round((correct.length / article.mcqs.length) * 100) });
    }
  }

  function tryAgain() {
    const incorrect = article.mcqs.flatMap((question, index) =>
      answers[index] !== question.answer ? [index] : [],
    );
    setRetry(incorrect.length ? incorrect : null);
    setAnswers(
      incorrect.length
        ? Object.fromEntries(
            Object.entries(answers).filter(([index]) => !incorrect.includes(Number(index))),
          )
        : {},
    );
    setPosition(0);
    setDirection("forward");
  }

  return (
    <TopicTitles.Provider value={topicTitles}>
      {onBack ? (
        <button className="text-button back" onClick={onBack}>
          <ArrowLeft size={16} />
          {backLabel}
        </button>
      ) : (
        <div className="reader-topbar">
          <nav className="reader-breadcrumb" aria-label="Breadcrumb">
            <Link href="/">Library</Link>
            <ChevronRight size={13} aria-hidden="true" />
            <Link href={libraryPath(article.subject)}>{article.subject}</Link>
            <ChevronRight size={13} aria-hidden="true" />
            <Link href={libraryPath(article.subject, article.system)}>{article.system}</Link>
          </nav>
          {!preview && (
            <div
              className={"chapter-tools" + (moreTools ? " show-more" : "")}
              role="group"
              aria-label="Chapter tools"
            >
              {article.mcqs.length > 0 && (
                <a
                  className="icon-button"
                  href="#practice"
                  title="Practice"
                  aria-label="Practice"
                  onClick={(event) => jumpTo(event, "practice")}
                >
                  <Play size={18} aria-hidden="true" />
                </a>
              )}
              <button
                className="icon-button"
                title="Save chapter"
                aria-label="Save chapter"
                disabled={pending}
                aria-pressed={!!progress?.bookmarked}
                onClick={() => void onProgress({ bookmarked: !progress?.bookmarked })}
              >
                <Bookmark
                  size={18}
                  fill={progress?.bookmarked ? "currentColor" : "none"}
                  aria-hidden="true"
                />
              </button>
              <button
                className="icon-button"
                title="Mark revised"
                aria-label="Mark revised"
                disabled={pending}
                aria-pressed={!!progress?.completed}
                onClick={() => void onProgress({ completed: !progress?.completed })}
              >
                <Check size={18} aria-hidden="true" />
              </button>
              <span className="tool-extra">
                <ReadingControls
                  articleRef={articleRef}
                  storageKey={
                    "med-chapters:highlights:" + article.slug + ":" + (article.version ?? 0)
                  }
                  notesVisible={mode === "notes"}
                  notify={notify}
                  chapter={
                    signedIn && !preview
                      ? { slug: article.slug, title: article.title, version: article.version ?? 0 }
                      : undefined
                  }
                />
              </span>
              <button
                className="icon-button tool-extra"
                title={sheet ? "Back to full notes" : "Quick revision sheet"}
                aria-label="Quick revision sheet"
                aria-pressed={sheet}
                onClick={() => {
                  if (!hasPremium(tier)) {
                    router.push("/premium");
                    return;
                  }
                  setMode("notes");
                  setSheet(!sheet);
                  window.scrollTo({ top: 0 });
                }}
              >
                <ScrollText size={18} aria-hidden="true" />
              </button>
              <button
                className="icon-button"
                title={hasPremium(tier) ? "Download notes" : "Download notes (Premium)"}
                aria-label={hasPremium(tier) ? "Download notes" : "Download notes (Premium)"}
                disabled={downloadBusy}
                onClick={() => {
                  if (hasPremium(tier)) void download();
                  else router.push("/premium");
                }}
              >
                <Download size={18} aria-hidden="true" />
              </button>
              <button
                className="icon-button tool-extra"
                title={focus ? "Exit focus" : "Focus mode"}
                aria-label={focus ? "Exit focus" : "Focus mode"}
                aria-pressed={focus}
                onClick={() => setFocus(!focus)}
              >
                {focus ? (
                  <Minimize2 size={18} aria-hidden="true" />
                ) : (
                  <Maximize2 size={18} aria-hidden="true" />
                )}
              </button>
              {signedIn && (
                <button
                  className="icon-button tool-extra"
                  title="Report correction"
                  aria-label="Report correction"
                  onClick={() => {
                    setMode("notes");
                    requestAnimationFrame(() => {
                      const details = correctionRef.current;
                      if (!details) return;
                      details.open = true;
                      details.querySelector("textarea")?.focus();
                    });
                  }}
                >
                  <MessageSquare size={18} aria-hidden="true" />
                </button>
              )}
              <button
                className="icon-button tool-more"
                title={moreTools ? "Fewer tools" : "More tools"}
                aria-label={moreTools ? "Fewer tools" : "More tools"}
                aria-expanded={moreTools}
                onClick={() => setMoreTools(!moreTools)}
              >
                <MoreHorizontal size={18} aria-hidden="true" />
              </button>
            </div>
          )}
        </div>
      )}
      <div
        className={
          "reading-layout" +
          (!preview && library ? " with-directory" : "") +
          (focus ? " focus-mode" : "")
        }
      >
        {!preview && library && <TopicNavigation article={article} library={library} />}
        <article className="reading" ref={articleRef} data-spacing={spacing}>
          <div className="article-meta">
            <span className={"badge " + (article.status === "sample" ? "unreviewed" : "")}>
              {statusLabel(article)}
            </span>
            {article.reviewedAt && (
              <span>
                {article.reviewer ? (
                  article.reviewer + " · "
                ) : (
                  <>
                    <a href="/about">by a doctor</a> ·{" "}
                  </>
                )}
                {new Date(article.reviewedAt).toLocaleDateString("en-IN", {
                  timeZone: "Asia/Kolkata",
                  day: "numeric",
                  month: "short",
                  year: "numeric",
                })}
              </span>
            )}
          </div>
          <div className="reading-progress" aria-hidden="true">
            <span ref={progressBar} />
          </div>
          <h1>{article.title}</h1>
          <p className="article-summary">{article.summary}</p>
          <p className="topic-glance">
            <span>
              {sectionCount + (article.lock?.sections ?? 0)}{" "}
              {sectionCount + (article.lock?.sections ?? 0) === 1 ? "section" : "sections"}
            </span>
            <span>{readingMinutes} min read</span>
            {article.mcqs.length > 0 && (
              <a href="#practice" onClick={(event) => jumpTo(event, "practice")}>
                {article.mcqs.length} practice{" "}
                {article.mcqs.length === 1 ? "question" : "questions"}
              </a>
            )}
          </p>
          {hasDiagram && (
            <div
              className="reader-tabs"
              role="tablist"
              aria-label="Topic views"
              onKeyDown={(event) => {
                if (!["ArrowLeft", "ArrowRight", "Home", "End"].includes(event.key)) return;
                event.preventDefault();
                const nextMode =
                  event.key === "Home"
                    ? "notes"
                    : event.key === "End"
                      ? "diagram"
                      : mode === "notes"
                        ? "diagram"
                        : "notes";
                setMode(nextMode);
                document.getElementById("tab-" + nextMode)?.focus();
              }}
            >
              <button
                id="tab-notes"
                role="tab"
                aria-selected={mode === "notes"}
                aria-controls="panel-notes"
                tabIndex={mode === "notes" ? 0 : -1}
                onClick={() => setMode("notes")}
              >
                Notes
              </button>
              <button
                id="tab-diagram"
                role="tab"
                aria-selected={mode === "diagram"}
                aria-controls="panel-diagram"
                tabIndex={mode === "diagram" ? 0 : -1}
                onClick={() => setMode("diagram")}
              >
                Diagram
              </button>
            </div>
          )}
          {hasDiagram && (
            <section
              id="panel-diagram"
              role="tabpanel"
              aria-labelledby="tab-diagram"
              hidden={mode !== "diagram"}
            >
              <DiagramViewer />
            </section>
          )}
          {sheet && (
            <section className="revision-sheet" aria-label="Quick revision sheet">
              <div className="revision-sheet-bar">
                <strong>Quick revision sheet</strong>
                <span>Key boxes, tables, trees and recall from this topic</span>
                <button className="secondary" onClick={() => window.print()}>
                  <Printer size={15} aria-hidden="true" /> Print or save PDF
                </button>
                <button className="text-button" onClick={() => setSheet(false)}>
                  Full notes
                </button>
              </div>
              <RichContent
                body={revisionSheetMarkdown(article)}
                references={article.references.length}
                onCite={jumpTo}
                explanation="high-yield"
              />
            </section>
          )}
          <div
            id="panel-notes"
            role={hasDiagram ? "tabpanel" : undefined}
            aria-labelledby={hasDiagram ? "tab-notes" : undefined}
            hidden={mode !== "notes" || sheet}
          >
            <RichContent
              key={article.slug + ":" + (article.version ?? 0)}
              body={article.body}
              references={article.references.length}
              onCite={jumpTo}
              collapsible
              explanation={explanation}
              tools={
                <div className="note-preferences" role="group" aria-label="Note display">
                  {hasDetail && (
                    <div className="segmented" role="group" aria-label="Explanation view">
                      <button
                        aria-pressed={explanation === "high-yield"}
                        onClick={() => notePreference("high-yield", spacing)}
                      >
                        High-yield
                      </button>
                      <button
                        aria-pressed={explanation === "detailed"}
                        onClick={() => notePreference("detailed", spacing)}
                      >
                        Detailed
                      </button>
                    </div>
                  )}
                  <div className="segmented" role="group" aria-label="Spacing">
                    <button
                      aria-pressed={spacing === "compact"}
                      onClick={() => notePreference(explanation, "compact")}
                    >
                      Compact
                    </button>
                    <button
                      aria-pressed={spacing === "comfortable"}
                      onClick={() => notePreference(explanation, "comfortable")}
                    >
                      Spacious
                    </button>
                  </div>
                </div>
              }
              afterBlock={(block, index, blocks) => (
                <>
                  {hasDiagram &&
                    block.kind === "paragraph" &&
                    (blocks[index - 1]?.text === "Pinna landmarks" ||
                      (!blocks.some((item) => item.text === "Pinna landmarks") && index === 0)) && (
                      <DiagramViewer />
                    )}
                  {index === recallAfter && recall}
                </>
              )}
            />
            {recallAfter < 0 && recall}
            <LockNotice lock={article.lock} part="notes" slug={article.slug} />
            {!article.pearls.length && addFlashcards}
            {!!article.flashcards?.length && (
              <section
                className="chapter-flashcards"
                id="flashcards"
                data-section
                aria-label="Flashcards"
              >
                <h2>Flashcards</h2>
                <p className="muted">
                  Tap a card to flip it. Cards you didn&apos;t know are added to Revision.
                </p>
                <FlipDeck
                  title={article.title}
                  busy={cardsBusy}
                  saved={savedCards}
                  onAdd={
                    preview || article.status !== "published"
                      ? undefined
                      : (card) => void saveCard(card.id, false)
                  }
                  onKnown={
                    preview || article.status !== "published" || !signedIn
                      ? undefined
                      : (card, knew) => {
                          if (!knew) void saveCard(card.id, true);
                        }
                  }
                  cards={article.flashcards.map((card, index) => ({
                    id: String(index),
                    front: card.front,
                    back: card.back,
                    tag: article.topic || article.subject,
                  }))}
                />
              </section>
            )}
            <section
              className="practice"
              id="practice"
              data-section
              aria-label="Practice questions"
            >
              <h2>Practice this topic</h2>
              <p className="question-provenance">Original practice questions</p>
              {article.mcqs.length === 0 && !article.lock?.mcqs && <p>No questions yet.</p>}
              {currentQuestions.length > 0 && (
                <div className="practice-tile">
                  <p className="practice-position" aria-live="polite">
                    Question {position + 1} of {currentQuestions.length}
                    {retry ? " · Retry" : ""}
                  </p>
                  <div
                    className="practice-slide-window"
                    onTouchStart={(event) => {
                      const touch = event.touches.length === 1 ? event.touches[0] : null;
                      touchStart.current = touch ? { x: touch.clientX, y: touch.clientY } : null;
                    }}
                    onTouchCancel={() => {
                      touchStart.current = null;
                    }}
                    onTouchEnd={(event) => {
                      const start = touchStart.current;
                      touchStart.current = null;
                      const touch = event.changedTouches[0];
                      if (!start || !touch) return;
                      const dx = touch.clientX - start.x;
                      const dy = touch.clientY - start.y;
                      if (Math.abs(dx) > 50 && Math.abs(dx) > Math.abs(dy) * 1.5)
                        moveQuestion(dx < 0 ? 1 : -1);
                    }}
                  >
                    {currentQuestions.slice(position, position + 1).map((index) => {
                      const question = article.mcqs[index];
                      const shown = answers[index] !== undefined;
                      return (
                        <Fragment key={index}>
                          {question.case && (
                            <div className="question-case">
                              <strong>
                                {article.mcqs[index - 1]?.case === question.case
                                  ? "Same case, continued"
                                  : "Case"}
                              </strong>
                              <p>
                                <Inline
                                  text={question.case}
                                  references={article.references.length}
                                  onCite={jumpTo}
                                />
                              </p>
                            </div>
                          )}
                          <fieldset className={"question practice-slide " + direction}>
                            {question.image && (
                              <img
                                className="question-image"
                                src={question.image}
                                alt={"Image for question " + (index + 1)}
                              />
                            )}
                            <legend ref={questionHeading} tabIndex={-1}>
                              {index + 1}. {question.question}
                            </legend>
                            <div
                              className="options"
                              role="radiogroup"
                              aria-label={"Question " + (index + 1)}
                            >
                              {question.options.map((option, optionIndex) => (
                                <label
                                  className={
                                    "option " +
                                    (answers[index] === optionIndex ? "selected " : "") +
                                    (shown && optionIndex === question.answer
                                      ? "correct"
                                      : shown && answers[index] === optionIndex
                                        ? "incorrect"
                                        : "")
                                  }
                                  key={optionIndex}
                                >
                                  <input
                                    type="radio"
                                    name={"question-" + index}
                                    value={optionIndex}
                                    checked={answers[index] === optionIndex}
                                    disabled={shown}
                                    onChange={() => choose(index, optionIndex)}
                                  />
                                  <span className="option-letter">{"ABCD"[optionIndex]}</span>
                                  <span>{option}</span>
                                  {shown && optionIndex === question.answer && (
                                    <Check size={16} aria-label="Correct answer" />
                                  )}
                                </label>
                              ))}
                            </div>
                            {shown && (
                              <div className="explanation" aria-live="polite">
                                <h3>
                                  {answers[index] === question.answer ? "Correct" : "Incorrect"}
                                </h3>
                                {question.explanations.map((explanation, optionIndex) => (
                                  <p key={optionIndex}>
                                    <strong>{"ABCD"[optionIndex]}.</strong> {explanation}
                                  </p>
                                ))}
                                <dl>
                                  <div>
                                    <dt>Key clue</dt>
                                    <dd>{question.clue}</dd>
                                  </div>
                                  <div>
                                    <dt>Common pitfall</dt>
                                    <dd>{question.trap}</dd>
                                  </div>
                                  <div>
                                    <dt>Takeaway</dt>
                                    <dd>{citedText(question.takeaway)}</dd>
                                  </div>
                                </dl>
                                <a href="#recall" onClick={(event) => jumpTo(event, "recall")}>
                                  Review notes ↑
                                </a>
                                {!preview && article.status === "published" && (
                                  <ShareButtons
                                    url={"/topic/" + article.slug + "#practice"}
                                    text={
                                      "Can you answer this? " + withoutCitations(question.question)
                                    }
                                    card={{
                                      question: withoutCitations(question.question),
                                      options: question.options.map(withoutCitations),
                                    }}
                                  />
                                )}
                              </div>
                            )}
                          </fieldset>
                        </Fragment>
                      );
                    })}
                  </div>
                  <div className="practice-navigation">
                    <button
                      className="secondary"
                      disabled={position === 0}
                      onClick={() => moveQuestion(-1)}
                    >
                      Previous
                    </button>
                    {position + 1 < currentQuestions.length && (
                      <button
                        className={
                          answers[currentQuestions[position]] !== undefined
                            ? "primary"
                            : "secondary"
                        }
                        onClick={() => moveQuestion(1)}
                      >
                        {answers[currentQuestions[position]] !== undefined ? "Next" : "Skip"}{" "}
                        <ChevronRight size={16} aria-hidden="true" />
                      </button>
                    )}
                  </div>
                </div>
              )}
              <LockNotice lock={article.lock} part="practice" slug={article.slug} />
              {complete && (
                <div className="score" role="status">
                  <strong>
                    {correctCount} / {article.mcqs.length} correct
                  </strong>
                  <button className="secondary" onClick={tryAgain}>
                    {correctCount < article.mcqs.length ? "Retry incorrect" : "Practice again"}
                  </button>
                </div>
              )}
            </section>
            {article.references.length > 0 && (
              <section id="references" className="references-section" data-section>
                <h2>References</h2>
                <ol className="references">
                  {article.references.map((reference, index) => (
                    <li id={"reference-" + (index + 1)} key={index}>
                      <a href={reference.url} target="_blank" rel="noopener noreferrer">
                        {reference.title}
                      </a>
                      <div className="reference-metadata">
                        {reference.pmid && (
                          <a
                            href={"https://pubmed.ncbi.nlm.nih.gov/" + reference.pmid + "/"}
                            target="_blank"
                            rel="noopener noreferrer"
                          >
                            PMID {reference.pmid}
                          </a>
                        )}
                        {reference.doi && (
                          <a
                            href={"https://doi.org/" + encodeURIComponent(reference.doi)}
                            target="_blank"
                            rel="noopener noreferrer"
                          >
                            DOI {reference.doi}
                          </a>
                        )}
                        {reference.isbn && <span>ISBN {reference.isbn}</span>}
                        {reference.edition && <span>Edition {reference.edition}</span>}
                        {reference.chapter && <span>Chapter {reference.chapter}</span>}
                        {reference.pages && <span>Pages {reference.pages}</span>}
                      </div>
                    </li>
                  ))}
                </ol>
              </section>
            )}
            {!preview && article.status === "published" && (
              <details className="report-correction" ref={correctionRef}>
                <summary>Spotted an error? Report it</summary>
                {!signedIn ? (
                  <p className="muted">
                    <a href={"/signin?return_to=" + encodeURIComponent("/topic/" + article.slug)}>
                      Sign in free
                    </a>{" "}
                    to send a correction to our doctors.
                  </p>
                ) : (
                  <form
                    onSubmit={(event) => {
                      event.preventDefault();
                      void reportCorrection();
                    }}
                  >
                    <label>
                      What is wrong, and where? (A source helps our doctors check it.)
                      <textarea
                        minLength={10}
                        maxLength={3000}
                        required
                        value={report}
                        onChange={(event) => setReport(event.target.value)}
                      />
                    </label>
                    <button
                      className="secondary"
                      disabled={reportBusy || report.trim().length < 10}
                    >
                      Submit correction
                    </button>
                  </form>
                )}
              </details>
            )}
            {(connections.buildsOn.length > 0 ||
              connections.leadsTo.length > 0 ||
              connections.mentionedIn.length > 0) && (
              <section className="connections" aria-label="Connected topics">
                {connections.buildsOn.length > 0 && (
                  <div>
                    <h2>Read first</h2>
                    {connections.buildsOn.map((topic) => (
                      <Link key={topic.slug} href={"/topic/" + topic.slug}>
                        {topic.title} →
                      </Link>
                    ))}
                  </div>
                )}
                {connections.leadsTo.length > 0 && (
                  <div>
                    <h2>Leads to</h2>
                    {connections.leadsTo.map((topic) => (
                      <Link key={topic.slug} href={"/topic/" + topic.slug}>
                        {topic.title} →
                      </Link>
                    ))}
                  </div>
                )}
                {connections.mentionedIn.length > 0 && (
                  <div>
                    <h2>Mentioned in</h2>
                    {connections.mentionedIn.map((topic) => (
                      <Link key={topic.slug} href={"/topic/" + topic.slug}>
                        {topic.title} →
                      </Link>
                    ))}
                  </div>
                )}
              </section>
            )}
            {otherRelated.length > 0 && (
              <section className="related">
                <h2>Related topics</h2>
                {otherRelated.map((topic) => (
                  <a key={topic.slug} href={"/topic/" + topic.slug}>
                    {topic.title} →
                  </a>
                ))}
              </section>
            )}
          </div>
        </article>
        <aside className="reading-outline">
          <details
            className="outline-contents"
            open={contentsOpen}
            onToggle={(event) => setContentsOpen(event.currentTarget.open)}
          >
            <summary>Contents</summary>
            <nav aria-label="Article sections" ref={outlineNav}>
              {headings.map((block) => (
                <a
                  key={block.id}
                  href={"#" + block.anchor}
                  data-level={block.level}
                  aria-current={
                    mode === "notes" && activeSection === block.anchor ? "location" : undefined
                  }
                  onClick={(event) => jumpTo(event, block.anchor!)}
                >
                  {block.text}
                </a>
              ))}
              {!!article.pearls.length && recallAfter < 0 && (
                <a
                  href="#recall"
                  aria-current={activeSection === "recall" ? "location" : undefined}
                  onClick={(event) => jumpTo(event, "recall")}
                >
                  Rapid recall
                </a>
              )}
              <a
                href="#practice"
                aria-current={activeSection === "practice" ? "location" : undefined}
                onClick={(event) => jumpTo(event, "practice")}
              >
                Practice
              </a>
              {article.references.length > 0 && (
                <a
                  href="#references"
                  aria-current={activeSection === "references" ? "location" : undefined}
                  onClick={(event) => jumpTo(event, "references")}
                >
                  References
                </a>
              )}
            </nav>
          </details>
          {gallery.length > 0 && (
            <section className="outline-photos" aria-label="Photos in this chapter">
              <h2>
                Photos <span>{gallery.length}</span>
              </h2>
              <div>
                {gallery.map((item, index) => (
                  <button
                    type="button"
                    key={item.source + index}
                    title={item.caption}
                    aria-label={"Show photo: " + (item.caption || "illustration")}
                    onClick={() => {
                      if (mode !== "notes") setMode("notes");
                      requestAnimationFrame(() => openPhotoTile(item.tile));
                    }}
                  >
                    <img src={item.source} alt="" loading="lazy" />
                  </button>
                ))}
              </div>
            </section>
          )}
        </aside>
      </div>
    </TopicTitles.Provider>
  );
}
