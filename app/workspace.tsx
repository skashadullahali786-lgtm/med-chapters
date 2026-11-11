"use client";

import { brandName } from "@/lib/brand";
import Skeleton from "./ui/skeleton";

import { useCallback, useEffect, useRef, useState } from "react";
import Link from "@/app/ui/plain-link";
import { useRouter } from "next/navigation";
import { ArrowRight, Bookmark, Check, ChevronDown, Moon, Search, Sun, X } from "lucide-react";
import { seed, subjects } from "@/lib/content";
import type { GatedArticle as Article } from "@/lib/gating";
import {
  message,
  post,
  request,
  statusLabel,
  type ProgressMap,
  type StudyProgress,
  type StudyUpdate,
} from "@/lib/client";
import ArticleReader from "./ui/article-reader";
import Editorial from "./ui/editorial";
import EarDiagram from "./ui/ear-diagram";
import RevisionWorkspace from "./ui/revision";
import { useReadingPosition } from "@/lib/reading-position";
import { useStoredValue, writeStoredValue } from "@/lib/client-state";
import type { ViewerSummary } from "./viewer";
import AccountMenu from "./ui/account-menu";
import SiteFooter from "./ui/site-footer";
import HomeHero from "./ui/home-hero";
import PrintStamp from "./ui/print-stamp";
import BottomNav from "./ui/bottom-nav";
import type { HomeData } from "@/lib/home";
import { searchInside } from "@/lib/text-search";
import { searchScore, relatedTopics } from "@/lib/search";

type View = "library" | "saved" | "revision" | "admin";
const navigation: { id: View; title: string }[] = [
  { id: "library", title: "Library" },
  { id: "saved", title: "Saved" },
  { id: "revision", title: "Revision" },
  { id: "admin", title: "Manage" },
];

const themeKey = "pg-theme";

function isView(value: string | undefined): value is View {
  return navigation.some((item) => item.id === value);
}

export default function Workspace({
  viewer,
  home,
  initialArticle,
  initialView,
  initialSubject,
  initialSystem,
}: {
  viewer: ViewerSummary;
  /** Landing content for the library page, read on the server. */
  home?: HomeData;
  initialArticle?: Article;
  /** Search parameters read on the server, so the first render already matches the URL. */
  initialView?: string;
  initialSubject?: string;
  initialSystem?: string;
}) {
  // `user` is the editor's name (editing tools); `signedIn` covers editors and readers.
  const user = viewer.kind === "editor" ? viewer.name : null;
  const signedIn = viewer.kind !== "visitor";
  const startSubject =
    initialSubject && subjects.includes(initialSubject) ? initialSubject : undefined;
  const router = useRouter();
  const [view, setView] = useState<View>(isView(initialView) ? initialView : "library");
  const [rows, setRows] = useState<Article[]>([]);
  const [published, setPublished] = useState<Article[]>([]);
  const [progress, setProgress] = useState<ProgressMap>({});
  const readingPosition = useReadingPosition();
  const [query, setQuery] = useState("");
  const [expanded, setExpanded] = useState<string[] | null>(null);
  const [showEmpty, setShowEmpty] = useState(false);
  const [expandedTopics, setExpandedTopics] = useState<string[] | null>(null);
  const [subject, setSubject] = useState(startSubject ?? "All subjects");
  const [system, setSystem] = useState(startSubject ? initialSystem || "" : "");
  const dark = useStoredValue(themeKey) === "dark";
  const setDark = (next: boolean) => writeStoredValue(themeKey, next ? "dark" : "light");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [savingProgress, setSavingProgress] = useState(false);
  const search = useRef<HTMLInputElement>(null);
  const noticeTimer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);

  const notify = useCallback((text: string) => {
    clearTimeout(noticeTimer.current);
    setNotice(text);
    noticeTimer.current = setTimeout(() => setNotice(""), 6000);
  }, []);

  // State is only set in promise callbacks, so the mount effect below can call this directly.
  const fetchLibrary = useCallback(
    () =>
      Promise.all([
        user ? request<Article[]>("/api/library") : Promise.resolve([]),
        signedIn ? request<StudyProgress[]>("/api/progress") : Promise.resolve([]),
        request<Article[]>("/api/library?view=published"),
      ])
        .then(
          ([articles, savedProgress, reviewed]) => {
            setRows(articles);
            setPublished(reviewed);
            setProgress(Object.fromEntries(savedProgress.map((item) => [item.slug, item])));
          },
          (failure) => setError(message(failure)),
        )
        .finally(() => setLoading(false)),
    [user, signedIn],
  );

  const load = useCallback(async () => {
    setLoading(true);
    setError("");
    await fetchLibrary();
  }, [fetchLibrary]);

  useEffect(() => {
    void fetchLibrary();
    return () => clearTimeout(noticeTimer.current);
  }, [fetchLibrary]);

  useEffect(() => {
    document.documentElement.dataset.theme = dark ? "dark" : "light";
  }, [dark]);

  useEffect(() => {
    function shortcut(event: KeyboardEvent) {
      if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === "k") {
        event.preventDefault();
        if (initialArticle) {
          router.push("/?search=1");
          return;
        }
        setView("library");
        requestAnimationFrame(() => search.current?.focus());
      }
    }
    window.addEventListener("keydown", shortcut);
    if (new URLSearchParams(window.location.search).has("search")) search.current?.focus();
    return () => window.removeEventListener("keydown", shortcut);
  }, [initialArticle, router]);

  function navigate(next: View) {
    if (initialArticle) {
      router.push("/?view=" + next);
      return;
    }
    window.history.replaceState(null, "", next === "library" ? "/" : "/?view=" + next);
    setView(next);
    setQuery("");
    setExpanded(null);
    setExpandedTopics(null);
    setSubject("All subjects");
    setSystem("");
  }

  function filterSubject(nextSubject: string, nextSystem = "") {
    setExpanded(null);
    setExpandedTopics(null);
    setSubject(nextSubject);
    setSystem(nextSystem);
    const params = new URLSearchParams(window.location.search);
    params.delete("subject");
    params.delete("system");
    if (nextSubject !== "All subjects") params.set("subject", nextSubject);
    if (nextSystem) params.set("system", nextSystem);
    window.history.replaceState(null, "", "/" + (params.size ? "?" + params.toString() : ""));
  }

  async function updateProgress(slug: string, change: StudyUpdate) {
    if (savingProgress) return;
    if (!signedIn) {
      notify("Sign in free to save progress.");
      return;
    }
    setSavingProgress(true);
    try {
      const next = await post<StudyProgress>("/api/progress", { slug, ...change });
      setProgress((current) => ({ ...current, [slug]: next }));
    } catch (failure) {
      notify(message(failure));
    } finally {
      setSavingProgress(false);
    }
  }

  // Answers are saved one at a time, in order, so quick taps never drop an answer.
  const attemptQueue = useRef(Promise.resolve());
  function recordAttempt(answers: Record<number, number>, attempted: number[]) {
    if (!initialArticle || !signedIn) return Promise.resolve();
    const slug = initialArticle.slug;
    attemptQueue.current = attemptQueue.current.then(async () => {
      try {
        const result = await post<{ progress: StudyProgress }>("/api/study", {
          action: "attempt",
          slug,
          attempted,
          answers: Object.entries(answers).map(([index, selected]) => ({
            index: Number(index),
            selected,
          })),
        });
        setProgress((current) => ({ ...current, [slug]: result.progress }));
      } catch (failure) {
        notify(message(failure));
      }
    });
    return attemptQueue.current;
  }

  // The built-in sample chapter appears only in local development, never on the live site.
  const library =
    !import.meta.env.DEV || published.some((article) => article.slug === seed.slug)
      ? published
      : [seed, ...published];
  const resume =
    readingPosition && library.find((article) => article.slug === readingPosition.slug);
  const filtered = library
    .filter(
      (article) =>
        (view !== "saved" || progress[article.slug]?.bookmarked) &&
        (subject === "All subjects" || article.subject === subject) &&
        (!system || article.system === system),
    )
    .map((article) => ({ article, score: searchScore(article, query) }))
    .filter((result) => result.score > 0)
    .sort((a, b) => b.score - a.score)
    .map((result) => result.article);

  const topicsBySubject = new Map<string, Article[]>();
  for (const article of filtered) {
    const topics = topicsBySubject.get(article.subject);
    if (topics) topics.push(article);
    else topicsBySubject.set(article.subject, [article]);
  }
  const directorySubjects = subjects.filter(
    (item) =>
      (subject === "All subjects" || item === subject) &&
      ((!query.trim() && !system) || topicsBySubject.has(item)),
  );

  const availableSubjects = directorySubjects.filter((item) => topicsBySubject.has(item));
  const openSubjects =
    expanded ??
    (query.trim() || subject !== "All subjects" || system
      ? availableSubjects
      : availableSubjects.length === 1 && filtered.length <= 3
        ? availableSubjects
        : []);
  const topicKey = (subject: string, topic: string) => JSON.stringify([subject, topic]);
  const availableTopics = [
    ...new Set(filtered.map((article) => topicKey(article.subject, article.system))),
  ];
  const openTopics = expandedTopics ?? (query.trim() || system ? availableTopics : []);
  const allOpen =
    availableSubjects.length > 0 &&
    availableSubjects.every((item) => openSubjects.includes(item)) &&
    availableTopics.every((key) => openTopics.includes(key));

  const showHome =
    !!home && view === "library" && !query.trim() && subject === "All subjects" && !system;

  return (
    <div className="app">
      <a className="skip-link" href="#main">
        Skip to content
      </a>
      <header className="app-header">
        <Link
          className="brand"
          href="/"
          onClick={(event) => {
            // Already on the library page: reset the view in place instead of navigating.
            if (initialArticle || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey)
              return;
            event.preventDefault();
            navigate("library");
          }}
        >
          <span className="brand-mark" aria-hidden="true">
            <img src="/icon-192.png" width={56} height={56} alt="" />
          </span>
          {brandName}
        </Link>
        <nav aria-label="Main navigation">
          {navigation
            .filter((item) => item.id !== "admin" || user)
            .map((item) => (
              <button
                key={item.id}
                className={item.id === "admin" ? "manage-link" : ""}
                aria-current={!initialArticle && view === item.id ? "page" : undefined}
                onClick={() => navigate(item.id)}
              >
                {item.title}
              </button>
            ))}
          <a href="/test">Mock test</a>
          <Link href="/tools">Calculators</Link>
        </nav>
        <div className="header-actions">
          <button
            className="icon-button"
            aria-label={dark ? "Use light mode" : "Use dark mode"}
            onClick={() => setDark(!dark)}
          >
            {dark ? <Sun size={18} /> : <Moon size={18} />}
          </button>
          <AccountMenu viewer={viewer} />
        </div>
        <BottomNav
          current={
            initialArticle
              ? undefined
              : view === "saved"
                ? "saved"
                : view === "revision"
                  ? "revision"
                  : view === "library"
                    ? "home"
                    : undefined
          }
        />
      </header>
      <main className={"content" + (initialArticle ? " reader-content" : "")} id="main">
        {error && (
          <div className="error-banner" role="alert">
            <span>{error}</span>
            <button className="text-button" onClick={() => void load()}>
              Retry
            </button>
          </div>
        )}
        {initialArticle ? (
          <ArticleReader
            article={initialArticle}
            progress={progress[initialArticle.slug]}
            pending={savingProgress || loading}
            library={library}
            related={relatedTopics(initialArticle, library)}
            onProgress={(change) => updateProgress(initialArticle.slug, change)}
            onAttempt={recordAttempt}
            notify={notify}
            signedIn={signedIn}
            tier={viewer.tier}
            owner={[viewer.name, viewer.email].filter(Boolean).join(" · ")}
          />
        ) : (
          <>
            {showHome && <HomeHero home={home!} tier={viewer.tier} progress={progress} />}
            {(view === "library" || view === "saved") && (
              <section
                className={view === "library" ? "library-index" : undefined}
                aria-labelledby="library-title"
              >
                {showHome ? (
                  <h2 id="library-title" className="library-heading">
                    Library
                  </h2>
                ) : (
                  <h1 id="library-title">{view === "saved" ? "Saved" : "Library"}</h1>
                )}
                <form
                  className="library-filters"
                  role="search"
                  onSubmit={(event) => event.preventDefault()}
                >
                  <div className="search-field">
                    <Search size={18} aria-hidden="true" />
                    <input
                      ref={search}
                      type="search"
                      aria-label="Search topics"
                      placeholder="Search topics"
                      value={query}
                      onChange={(event) => {
                        setQuery(event.target.value);
                        setExpanded(null);
                        setExpandedTopics(null);
                      }}
                    />
                  </div>
                  <select
                    aria-label="Subject"
                    value={subject}
                    onChange={(event) => filterSubject(event.target.value)}
                  >
                    <option>All subjects</option>
                    {subjects.map((item) => (
                      <option key={item}>{item}</option>
                    ))}
                  </select>
                </form>
                {view === "library" && query.trim().length >= 3 && (
                  <SearchHits
                    hits={searchInside(filtered.slice(0, 40), query)}
                    query={query.trim()}
                  />
                )}
                {system && (
                  <div className="system-filter">
                    <span>{system}</span>
                    <button
                      className="icon-button"
                      aria-label="Clear system filter"
                      onClick={() => filterSubject(subject)}
                    >
                      <X size={14} />
                    </button>
                  </div>
                )}
                {view === "library" &&
                  resume &&
                  readingPosition &&
                  !query.trim() &&
                  subject === "All subjects" && (
                    <a
                      className="continue-reading"
                      href={
                        "/topic/" +
                        resume.slug +
                        (resume.version === readingPosition.version
                          ? "#" + readingPosition.section
                          : "")
                      }
                    >
                      <span>Continue reading</span>
                      <strong>{resume.title}</strong>
                      <ArrowRight size={16} aria-hidden="true" />
                    </a>
                  )}
                {view === "library" ? (
                  <section
                    className="subject-directory"
                    aria-labelledby="subject-directory-title"
                    aria-busy={loading}
                  >
                    <div className="directory-toolbar">
                      <h2 id="subject-directory-title">Subjects</h2>
                      {availableSubjects.length > 0 && (
                        <button
                          className="text-button"
                          onClick={() => {
                            setExpanded(allOpen ? [] : availableSubjects);
                            setExpandedTopics(allOpen ? [] : availableTopics);
                          }}
                        >
                          {allOpen ? "Collapse all" : "Expand all"}
                        </button>
                      )}
                    </div>
                    <div className="subject-rows">
                      {directorySubjects
                        .filter((item) => showEmpty || topicsBySubject.has(item))
                        .map((item) => {
                          const topics = topicsBySubject.get(item) ?? [];
                          const open = openSubjects.includes(item);
                          const panelId = "subject-topics-" + subjects.indexOf(item);
                          const groups = new Map<string, Article[]>();
                          if (open)
                            for (const article of topics) {
                              const group = groups.get(article.system);
                              if (group) group.push(article);
                              else groups.set(article.system, [article]);
                            }
                          return (
                            <section className="subject-row" key={item}>
                              <h3>
                                {topics.length ? (
                                  <button
                                    className="subject-row-label"
                                    aria-expanded={open}
                                    aria-controls={panelId}
                                    onClick={() =>
                                      setExpanded(
                                        open
                                          ? openSubjects.filter((name) => name !== item)
                                          : [...openSubjects, item],
                                      )
                                    }
                                  >
                                    <span>{item}</span>
                                    <span
                                      className="subject-count"
                                      aria-label={topics.length + " topics"}
                                    >
                                      {topics.length}
                                    </span>
                                    <ChevronDown size={16} aria-hidden="true" />
                                  </button>
                                ) : (
                                  <span className="subject-row-label subject-row-empty">
                                    <span>{item}</span>
                                    <span className="subject-count" aria-label="0 topics">
                                      0
                                    </span>
                                  </span>
                                )}
                              </h3>
                              {topics.length > 0 && (
                                <div id={panelId} className="subject-topics" hidden={!open}>
                                  {[...groups].map(([group, articles], groupIndex) => {
                                    const key = topicKey(item, group);
                                    const topicOpen = openTopics.includes(key);
                                    const topicPanelId = panelId + "-group-" + groupIndex;
                                    return (
                                      <div className="subject-system" key={group}>
                                        <h4>
                                          <button
                                            className="subject-topic-label"
                                            aria-expanded={topicOpen}
                                            aria-controls={topicPanelId}
                                            onClick={() =>
                                              setExpandedTopics(
                                                topicOpen
                                                  ? openTopics.filter((value) => value !== key)
                                                  : [...openTopics, key],
                                              )
                                            }
                                          >
                                            <span>{group || "Topics"}</span>
                                            <span
                                              className="subject-count"
                                              aria-label={articles.length + " articles"}
                                            >
                                              {articles.length}
                                            </span>
                                            <ChevronDown size={14} aria-hidden="true" />
                                          </button>
                                        </h4>
                                        <ul id={topicPanelId} hidden={!topicOpen}>
                                          {articles.map((article) => (
                                            <li key={article.slug}>
                                              <a href={"/topic/" + article.slug}>{article.title}</a>
                                              {progress[article.slug]?.completed && (
                                                <Check
                                                  size={14}
                                                  className="topic-done"
                                                  aria-label="Done"
                                                />
                                              )}
                                              {article.status === "sample" && (
                                                <span className="badge unreviewed">
                                                  {statusLabel(article)}
                                                </span>
                                              )}
                                            </li>
                                          ))}
                                        </ul>
                                      </div>
                                    );
                                  })}
                                </div>
                              )}
                            </section>
                          );
                        })}
                      {!showEmpty &&
                        directorySubjects.some((item) => !topicsBySubject.has(item)) && (
                          <button
                            className="text-button more-subjects"
                            onClick={() => setShowEmpty(true)}
                          >
                            Show{" "}
                            {directorySubjects.filter((item) => !topicsBySubject.has(item)).length}{" "}
                            more subjects (chapters coming soon)
                          </button>
                        )}
                    </div>
                    {!loading &&
                      filtered.length === 0 &&
                      (subject !== "All subjects" || query.trim() || system) && (
                        <p className="directory-empty">No matching topics.</p>
                      )}
                  </section>
                ) : (
                  <div className="topic-list" aria-busy={loading}>
                    {loading ? (
                      <Skeleton />
                    ) : (
                      filtered.map((article) => (
                        <article className="topic-row" key={article.slug}>
                          <div className="topic-details">
                            <div className="article-meta">
                              <span>{article.subject}</span>
                              {article.status === "sample" && (
                                <span className="badge unreviewed">{statusLabel(article)}</span>
                              )}
                            </div>
                            <h2>
                              <a href={"/topic/" + article.slug}>
                                {article.title}
                                <ArrowRight size={18} aria-hidden="true" />
                              </a>
                            </h2>
                            <p>{article.summary}</p>
                            <a
                              className="text-button topic-practice"
                              href={"/topic/" + article.slug + "#practice"}
                            >
                              {article.mcqs.length + ((article as Article).lock?.mcqs ?? 0)}{" "}
                              questions
                            </a>
                          </div>
                          {article.slug === seed.slug && (
                            <div className="topic-illustration" aria-hidden="true">
                              <EarDiagram />
                            </div>
                          )}
                          <Bookmark size={17} className="saved-icon" aria-label="Saved" />
                        </article>
                      ))
                    )}
                    {!loading && filtered.length === 0 && (
                      <div className="empty">
                        <p>
                          {query || subject !== "All subjects"
                            ? "No matching topics."
                            : "No saved topics."}
                        </p>
                        <button className="secondary" onClick={() => navigate("library")}>
                          Browse library
                        </button>
                      </div>
                    )}
                  </div>
                )}
              </section>
            )}
            {view === "revision" && (
              <RevisionWorkspace
                user={signedIn ? viewer.name : null}
                library={library}
                progress={progress}
                onRate={updateProgress}
                notify={notify}
              />
            )}
            <div hidden={view !== "admin"}>
              <Editorial user={user} articles={rows} reload={load} notify={notify} />
            </div>
          </>
        )}
      </main>
      <SiteFooter />
      <PrintStamp name={viewer.name} email={viewer.email} />
      {notice && (
        <div className="toast" role="status">
          <span>{notice}</span>
          <button
            className="icon-button"
            aria-label="Dismiss notification"
            onClick={() => setNotice("")}
          >
            <X size={16} />
          </button>
        </div>
      )}
    </div>
  );
}

/** "Found in the notes": matching lines inside chapters, linked to the section they are in. */
function SearchHits({ hits, query }: { hits: ReturnType<typeof searchInside>; query: string }) {
  if (!hits.length) return null;
  return (
    <section className="search-hits" aria-label="Found in the notes">
      <h2>Found in the notes</h2>
      <ul>
        {hits.map((hit, index) => (
          <li key={hit.slug + index}>
            <a
              href={
                "/topic/" +
                hit.slug +
                "?q=" +
                encodeURIComponent(query) +
                (hit.anchor ? "#" + hit.anchor : "")
              }
            >
              <span className="search-hit-where">
                {hit.title}
                {hit.heading ? " › " + hit.heading : ""}
              </span>
              <span className="search-hit-line">
                {hit.parts.map((part, i) =>
                  part.hit ? <mark key={i}>{part.text}</mark> : part.text,
                )}
              </span>
            </a>
          </li>
        ))}
      </ul>
    </section>
  );
}
