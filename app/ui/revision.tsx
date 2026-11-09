"use client";
import { useCallback, useEffect, useState, type ReactNode } from "react";
import { ArrowRight, ChevronRight, Plus } from "lucide-react";
import type { Article } from "@/lib/content";
import { message, post, request, type ProgressMap, type StudyUpdate } from "@/lib/client";
import { Inline } from "./rich-content";
import FlipDeck, { type DeckCard } from "./flip-deck";
import { isDue, type Rating } from "@/lib/learning";

type Question = Article["mcqs"][number];
type Mistake = {
  id: string;
  slug: string;
  questionIndex: number;
  question: Question;
  selected: number;
  createdAt: string;
};
type Card = {
  id: string;
  slug: string;
  front: string;
  back: string;
  dueAt: string;
  intervalDays: number;
  reviews: number;
};
type StudyData = { mistakes: Mistake[]; cards: Card[] };
type CardDraft = { id?: string; slug: string; front: string; back: string };
const emptyCard = (): CardDraft => ({ slug: "", front: "", back: "" });
const ratings: Rating[] = ["again", "hard", "good", "easy"];
const dueDate = (date: string) =>
  new Date(date).toLocaleDateString(undefined, { day: "numeric", month: "short" });
function RatingButtons({
  disabled,
  onRate,
}: {
  disabled: boolean;
  onRate: (rating: Rating) => void;
}) {
  return (
    <div className="rating-buttons">
      {ratings.map((rating) => (
        <button
          className={rating === "good" ? "primary" : "secondary"}
          disabled={disabled}
          key={rating}
          onClick={() => onRate(rating)}
        >
          {rating[0].toUpperCase() + rating.slice(1)}
        </button>
      ))}
    </div>
  );
}

function SubjectGroups<Item>({
  items,
  subjectOf,
  render,
  empty,
}: {
  items: Item[];
  subjectOf: (item: Item) => string;
  render: (item: Item) => ReactNode;
  empty: string;
}) {
  if (!items.length) return <p className="empty">{empty}</p>;
  const groups = new Map<string, Item[]>();
  for (const item of items) {
    const subject = subjectOf(item);
    const group = groups.get(subject);
    if (group) group.push(item);
    else groups.set(subject, [item]);
  }
  const ordered = [...groups].sort(
    ([left], [right]) =>
      Number(left === "Unassigned") - Number(right === "Unassigned") || left.localeCompare(right),
  );
  return (
    <div className="revision-subjects">
      {ordered.map(([subject, entries]) => (
        <details key={subject} className="revision-subject">
          <summary>
            <ChevronRight size={16} aria-hidden="true" />
            <span>{subject}</span>
            <span className="badge">{entries.length}</span>
          </summary>
          <div className="revision-subject-content">{entries.map(render)}</div>
        </details>
      ))}
    </div>
  );
}

function MissedQuestion({
  item,
  topic,
  onDone,
  notify,
}: {
  item: Mistake;
  topic?: Article;
  onDone: () => void;
  notify: (text: string) => void;
}) {
  const [selected, setSelected] = useState<number | null>(null);
  const [correct, setCorrect] = useState<boolean | null>(null);
  const [busy, setBusy] = useState(false);
  async function submit() {
    if (selected === null) return;
    setBusy(true);
    try {
      const result = await post<{ correct: boolean }>("/api/study", {
        action: "mistake",
        id: item.id,
        selected,
      });
      setCorrect(result.correct);
    } catch (error) {
      notify(message(error));
    } finally {
      setBusy(false);
    }
  }
  return (
    <article className="missed-question">
      {topic ? (
        <a className="text-button" href={"/topic/" + item.slug + "#practice"}>
          {topic.title}
        </a>
      ) : (
        <span>{item.slug}</span>
      )}
      <fieldset className="question">
        <legend>{item.question.question}</legend>
        <div className="options">
          {item.question.options.map((option, index) => (
            <label
              className={
                "option " +
                (selected === index ? "selected " : "") +
                (correct !== null && index === item.question.answer ? "correct" : "")
              }
              key={index}
            >
              <input
                type="radio"
                name={item.id}
                checked={selected === index}
                disabled={correct !== null}
                onChange={() => setSelected(index)}
              />
              <span>{"ABCD"[index]}</span>
              {option}
            </label>
          ))}
        </div>
      </fieldset>
      {correct === null ? (
        <div className="button-row">
          <button
            className="primary"
            disabled={selected === null || busy}
            onClick={() => void submit()}
          >
            Check answer
          </button>
        </div>
      ) : (
        <div className="mistake-result" role="status">
          <strong>{correct ? "Correct" : "Incorrect"}</strong>
          <p>{item.question.explanations[item.question.answer]}</p>
          <p>{item.question.takeaway}</p>
          <details>
            <summary>All explanations</summary>
            <ol type="A">
              {item.question.explanations.map((explanation, index) => (
                <li key={index}>
                  <strong>{item.question.options[index]}</strong>
                  <p>{explanation}</p>
                </li>
              ))}
            </ol>
          </details>
          <button
            className="secondary"
            onClick={
              correct
                ? onDone
                : () => {
                    setCorrect(null);
                    setSelected(null);
                  }
            }
          >
            {correct ? "Done" : "Try again"}
          </button>
        </div>
      )}
      {correct === null && (
        <details>
          <summary>Previous answer</summary>
          <p>{item.question.options[item.selected]}</p>
          <p>{item.question.explanations[item.selected]}</p>
        </details>
      )}
    </article>
  );
}
export default function Revision({
  user,
  library,
  progress,
  onRate,
  notify,
}: {
  user: string | null;
  library: Article[];
  progress: ProgressMap;
  onRate: (slug: string, update: StudyUpdate) => Promise<void>;
  notify: (text: string) => void;
}) {
  const [subject, setSubject] = useState("");
  const [tab, setTab] = useState<"Due" | "Missed" | "Flashcards">("Due");
  const [data, setData] = useState<StudyData>({ mistakes: [], cards: [] });
  const [fetching, setLoading] = useState(true);
  const loading = user ? fetching : false;
  const [error, setError] = useState("");
  const [busy, setBusy] = useState("");
  const [cardDraft, setCardDraft] = useState<CardDraft | null>(null);
  const [revealed, setRevealed] = useState<Record<string, boolean>>({});
  const [dueOnly, setDueOnly] = useState(false);
  /** Cards being studied one at a time, captured when the session starts. */
  const [deck, setDeck] = useState<DeckCard[] | null>(null);
  const load = useCallback(async () => {
    if (!user) return;
    await request<StudyData>("/api/study")
      .then(
        (next) => {
          setData(next);
          setError("");
        },
        (failure) => setError(message(failure)),
      )
      .finally(() => setLoading(false));
  }, [user]);
  useEffect(() => {
    void load();
  }, [load]);
  const dueTopics = library.filter((article) => {
    const item = progress[article.slug];
    return (
      isDue(item?.dueAt) || (!!item && !item.dueAt && (!!item.completed || item.score != null))
    );
  });
  const history = library.filter((article) => progress[article.slug]);
  const dueCards = data.cards.filter((card) => isDue(card.dueAt));
  const visibleCards = (dueOnly ? dueCards : data.cards)
    .slice()
    .sort((a, b) => a.dueAt.localeCompare(b.dueAt));
  const articleBySlug = new Map(library.map((article) => [article.slug, article]));
  const subjectOf = (item: { slug: string }) =>
    articleBySlug.get(item.slug)?.subject ?? "Unassigned";
  const revisionSubjects = [
    ...new Set([...dueTopics, ...history, ...data.mistakes, ...data.cards].map(subjectOf)),
  ].sort(
    (left, right) =>
      Number(left === "Unassigned") - Number(right === "Unassigned") || left.localeCompare(right),
  );
  const selectedSubject = revisionSubjects.includes(subject) ? subject : "";
  const matchesSubject = (item: { slug: string }) =>
    !selectedSubject || subjectOf(item) === selectedSubject;
  const dueCardsForSubject = dueCards.filter(matchesSubject);
  async function cardAction(key: string, input: unknown) {
    setBusy(key);
    try {
      await post("/api/study", input);
      await load();
      return true;
    } catch (failure) {
      notify(message(failure));
      return false;
    } finally {
      setBusy("");
    }
  }
  return (
    <section className="revision-workspace">
      <h1>Revision</h1>
      <nav className="editor-tabs" aria-label="Revision sections">
        {(["Due", "Missed", "Flashcards"] as const).map((item) => (
          <button
            key={item}
            aria-current={tab === item ? "page" : undefined}
            onClick={() => setTab(item)}
          >
            {item}
          </button>
        ))}
      </nav>
      {!user ? (
        <a className="secondary" href="/signin?return_to=/?view=revision" target="_top">
          Sign in free to revise
        </a>
      ) : (
        <>
          {error && (
            <div className="error-banner" role="alert">
              {error}
              <button className="text-button" onClick={() => void load()}>
                Retry
              </button>
            </div>
          )}
          {revisionSubjects.length > 0 && (
            <label className="revision-subject-filter">
              Subject
              <select value={selectedSubject} onChange={(event) => setSubject(event.target.value)}>
                <option value="">All subjects</option>
                {revisionSubjects.map((name) => (
                  <option key={name}>{name}</option>
                ))}
              </select>
            </label>
          )}
          {tab === "Due" && (
            <>
              <h2>Due topics</h2>
              {
                <SubjectGroups
                  items={dueTopics.filter(matchesSubject)}
                  subjectOf={subjectOf}
                  empty="No topics due."
                  render={(article) => (
                    <article className="due-topic" key={article.slug}>
                      <a href={"/topic/" + article.slug}>{article.title}</a>
                      <RatingButtons
                        disabled={!!busy}
                        onRate={async (rating) => {
                          setBusy(article.slug);
                          try {
                            await onRate(article.slug, { rating, completed: true });
                          } finally {
                            setBusy("");
                          }
                        }}
                      />
                    </article>
                  )}
                />
              }
              {dueCardsForSubject.length > 0 && (
                <button
                  className="secondary"
                  onClick={() => {
                    setDueOnly(true);
                    setTab("Flashcards");
                  }}
                >
                  Review {dueCardsForSubject.length}{" "}
                  {dueCardsForSubject.length === 1 ? "card" : "cards"}
                </button>
              )}
              <details className="revision-history">
                <summary>All studied topics</summary>
                {
                  <SubjectGroups
                    items={history.filter(matchesSubject)}
                    subjectOf={subjectOf}
                    empty="No study history."
                    render={(article) => (
                      <a
                        className="revision-row"
                        key={article.slug}
                        href={"/topic/" + article.slug}
                      >
                        <span>
                          <strong>{article.title}</strong>
                          <span className="revision-status">
                            {progress[article.slug].score != null
                              ? `${progress[article.slug].score}%`
                              : progress[article.slug].completed
                                ? "Revised"
                                : "Saved"}
                            {progress[article.slug].dueAt
                              ? ` · Next ${dueDate(progress[article.slug].dueAt!)}`
                              : ""}
                          </span>
                        </span>
                        <ArrowRight size={16} />
                      </a>
                    )}
                  />
                }
              </details>
            </>
          )}
          {tab === "Missed" &&
            (loading ? (
              <p className="empty">Loading…</p>
            ) : (
              <SubjectGroups
                items={data.mistakes.filter(matchesSubject)}
                subjectOf={subjectOf}
                empty="No missed questions."
                render={(item) => (
                  <MissedQuestion
                    item={item}
                    topic={articleBySlug.get(item.slug)}
                    key={item.id}
                    onDone={() => void load()}
                    notify={notify}
                  />
                )}
              />
            ))}

          {tab === "Flashcards" && (
            <>
              <div className="section-toolbar">
                <label className="checkbox-label">
                  <input
                    type="checkbox"
                    checked={dueOnly}
                    onChange={(event) => setDueOnly(event.target.checked)}
                  />
                  Due only
                </label>
                {visibleCards.some(matchesSubject) && (
                  <button
                    className="primary"
                    onClick={() =>
                      setDeck(
                        visibleCards.filter(matchesSubject).map((card) => ({
                          id: card.id,
                          front: card.front,
                          back: card.back,
                          tag: articleBySlug.get(card.slug)?.title ?? subjectOf(card),
                        })),
                      )
                    }
                  >
                    Study {visibleCards.filter(matchesSubject).length} cards
                  </button>
                )}
                <button className="secondary" onClick={() => setCardDraft(emptyCard())}>
                  <Plus size={16} />
                  New card
                </button>
              </div>
              {cardDraft && (
                <form
                  className="card-form"
                  onSubmit={async (event) => {
                    event.preventDefault();
                    if (await cardAction("edit", { action: "card", ...cardDraft }))
                      setCardDraft(null);
                  }}
                >
                  <label>
                    Front
                    <textarea
                      required
                      minLength={3}
                      maxLength={1000}
                      value={cardDraft.front}
                      onChange={(event) =>
                        setCardDraft({ ...cardDraft, front: event.target.value })
                      }
                    />
                  </label>
                  <label>
                    Back
                    <textarea
                      required
                      minLength={3}
                      maxLength={3000}
                      value={cardDraft.back}
                      onChange={(event) => setCardDraft({ ...cardDraft, back: event.target.value })}
                    />
                  </label>
                  <label>
                    Topic
                    <select
                      value={cardDraft.slug}
                      onChange={(event) => setCardDraft({ ...cardDraft, slug: event.target.value })}
                    >
                      <option value="">No topic</option>
                      {library.map((article) => (
                        <option key={article.slug} value={article.slug}>
                          {article.title}
                        </option>
                      ))}
                    </select>
                  </label>
                  <div className="button-row">
                    <button className="primary" disabled={!!busy}>
                      Save card
                    </button>
                    <button type="button" className="secondary" onClick={() => setCardDraft(null)}>
                      Cancel
                    </button>
                  </div>
                </form>
              )}
              {deck ? (
                <FlipDeck
                  cards={deck}
                  title={selectedSubject || "Flashcards"}
                  busy={!!busy}
                  onRate={(card, rating) =>
                    cardAction(card.id, { action: "rate", id: card.id, rating })
                  }
                  onExit={() => setDeck(null)}
                />
              ) : loading ? (
                <p className="empty">Loading…</p>
              ) : (
                <SubjectGroups
                  items={visibleCards.filter(matchesSubject)}
                  subjectOf={subjectOf}
                  empty={dueOnly ? "No cards due." : "No flashcards yet."}
                  render={(card) => (
                    <article className="flashcard" key={card.id}>
                      <div className="section-toolbar">
                        <span className="badge">
                          {isDue(card.dueAt) ? "Due" : "Next " + dueDate(card.dueAt)}
                        </span>
                        <button className="text-button" onClick={() => setCardDraft(card)}>
                          Edit
                        </button>
                      </div>
                      {articleBySlug.has(card.slug) && (
                        <a className="text-button" href={"/topic/" + card.slug}>
                          {articleBySlug.get(card.slug)?.title}
                        </a>
                      )}
                      <h3>
                        <Inline text={card.front} references={0} />
                      </h3>
                      {revealed[card.id] ? (
                        <>
                          <p>
                            <Inline text={card.back} references={0} />
                          </p>
                          <RatingButtons
                            disabled={!!busy}
                            onRate={async (rating) => {
                              if (
                                await cardAction(card.id, { action: "rate", id: card.id, rating })
                              )
                                setRevealed({ ...revealed, [card.id]: false });
                            }}
                          />
                        </>
                      ) : (
                        <button
                          className="secondary"
                          onClick={() => setRevealed({ ...revealed, [card.id]: true })}
                        >
                          Reveal answer
                        </button>
                      )}
                      <button
                        className="text-button archive-card"
                        disabled={!!busy}
                        onClick={() => void cardAction(card.id, { action: "archive", id: card.id })}
                      >
                        Archive
                      </button>
                    </article>
                  )}
                />
              )}
            </>
          )}
        </>
      )}
    </section>
  );
}
