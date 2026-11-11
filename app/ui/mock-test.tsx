"use client";

import { useEffect, useRef, useState } from "react";
import { Check, Crown, UserRound, X } from "lucide-react";
import type { TestMode, TestQuestion } from "@/lib/mock-test";
import { post, message } from "@/lib/client";
import ShareButtons from "./share-buttons";
import Confetti from "./confetti";
import FlagQuestion from "./flag-question";

/** Citation marks like [2] point at the chapter's reference list, which a test does not show. */
const clean = (text: string) => text.replace(/\s*\[\d+(?:\s*[,–-]\s*\d+)*\]/g, "");

const clock = (seconds: number) =>
  [Math.floor(seconds / 3600), Math.floor((seconds % 3600) / 60), seconds % 60]
    .map((part) => String(part).padStart(2, "0"))
    .join(":");

type Status = "not-visited" | "not-answered" | "answered" | "marked" | "answered-marked";
const legend: { status: Status; label: string }[] = [
  { status: "not-visited", label: "Not Visited" },
  { status: "not-answered", label: "Not Answered" },
  { status: "answered", label: "Answered" },
  { status: "marked", label: "Marked for Review" },
  { status: "answered-marked", label: "Answered & Marked for Review (will be evaluated)" },
];

/**
 * Exam-mode test laid out like the computer-based NEET-PG / INI-CET screen: candidate bar and
 * countdown, one question at a time, a colour-coded palette, and answers only after submitting.
 */
export default function MockTest({
  questions,
  premium,
  seconds,
  candidate,
  mode,
  subject,
  grand,
  flags = [],
}: {
  questions: TestQuestion[];
  premium: boolean;
  seconds: number;
  candidate: string;
  mode: TestMode;
  subject: string;
  /** This week's grand test (e.g. "2026-W46"): scored once, ranked against everyone. */
  grand?: string;
  /** Question ids the reader already flagged. */
  flags?: string[];
}) {
  const [grandRank, setGrandRank] = useState<{
    rank: number;
    takers: number;
    percentile: number;
  } | null>(null);
  const [saved, setSaved] = useState<{
    percentile?: number;
    best: number;
    taken: number;
  } | null>(null);
  const [saveError, setSaveError] = useState("");
  const [started, setStarted] = useState(false);
  const [agreed, setAgreed] = useState(false);
  const [submitted, setSubmitted] = useState(false);
  const [confirming, setConfirming] = useState(false);
  /** Saved answers (count for scoring) and the option currently selected on screen. */
  const [answers, setAnswers] = useState<Record<number, number>>({});
  const [selected, setSelected] = useState<number | undefined>(undefined);
  const [marked, setMarked] = useState<Record<number, boolean>>({});
  const [visited, setVisited] = useState<Record<number, boolean>>({ 0: true });
  const [current, setCurrent] = useState(0);
  const [left, setLeft] = useState(seconds);
  const top = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!started || submitted) return;
    const timer = setInterval(() => {
      setLeft((value) => {
        if (value <= 1) {
          setSubmitted(true);
          return 0;
        }
        return value - 1;
      });
    }, 1000);
    return () => clearInterval(timer);
  }, [started, submitted]);

  // The exam screen covers the page; stop the page behind it from scrolling.
  useEffect(() => {
    if (!started || submitted) return;
    document.documentElement.classList.add("exam-open");
    return () => document.documentElement.classList.remove("exam-open");
  }, [started, submitted]);

  useEffect(() => {
    if (!submitted) return;
    top.current?.scrollIntoView({ block: "start" });
    const answerList = questions.map((q, index) => ({
      slug: q.slug,
      index: q.index,
      selected: answers[index] ?? null,
    }));
    if (grand) {
      post<{ rank: number; takers: number; percentile: number }>("/api/grand-results", {
        week: grand,
        seconds: seconds - left,
        answers: answerList,
      }).then(setGrandRank, (failure) => setSaveError(message(failure)));
      return;
    }
    // Scored and saved on the server; wrong answers go to Revision → Missed.
    post<{ percentile?: number; best: number; taken: number }>("/api/test-results", {
      mode,
      subject,
      seconds: seconds - left,
      answers: questions.map((q, index) => ({
        slug: q.slug,
        index: q.index,
        selected: answers[index] ?? null,
      })),
    }).then(setSaved, (failure) => setSaveError(message(failure)));
    // Runs once, when the test is submitted.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [submitted]);

  const status = (index: number): Status => {
    const answered = answers[index] !== undefined;
    if (marked[index]) return answered ? "answered-marked" : "marked";
    if (answered) return "answered";
    return visited[index] ? "not-answered" : "not-visited";
  };
  const counts = Object.fromEntries(
    legend.map(({ status: item }) => [
      item,
      questions.filter((_, index) => status(index) === item).length,
    ]),
  ) as Record<Status, number>;

  function open(index: number) {
    const next = Math.max(0, Math.min(questions.length - 1, index));
    setCurrent(next);
    setSelected(answers[next]);
    setVisited((value) => ({ ...value, [next]: true }));
  }
  function save(mark: boolean) {
    if (selected !== undefined) setAnswers((value) => ({ ...value, [current]: selected }));
    setMarked((value) => ({ ...value, [current]: mark }));
    if (current + 1 < questions.length) open(current + 1);
  }
  function clear() {
    setSelected(undefined);
    setAnswers((value) => {
      const next = { ...value };
      delete next[current];
      return next;
    });
  }

  const correct = questions.filter((q, index) => answers[index] === q.answer).length;

  if (!started)
    return (
      <div className="test-card test-start">
        <h2>General instructions</h2>
        <ol className="exam-instructions">
          <li>
            The test has <strong>{questions.length} questions</strong> and lasts{" "}
            <strong>{Math.round(seconds / 60)} minutes</strong>. The clock at the top right counts
            down; the test submits itself when it reaches zero.
          </li>
          <li>
            Select an option and click <strong>Save &amp; Next</strong> to save your answer. An
            option that is selected but not saved is not counted.
          </li>
          <li>
            <strong>Mark for Review &amp; Next</strong> flags a question to revisit. A saved answer
            on a marked question is still evaluated.
          </li>
          <li>Click a number in the question palette to go straight to that question.</li>
          <li>The palette shows each question&apos;s status:</li>
        </ol>
        <ul className="exam-legend">
          {legend.map((item) => (
            <li key={item.status}>
              <span className={"exam-badge " + item.status}>1</span> {item.label}
            </li>
          ))}
        </ul>
        <label className="checkbox-label">
          <input
            type="checkbox"
            checked={agreed}
            onChange={(event) => setAgreed(event.target.checked)}
          />
          I have read the instructions and am ready to begin.
        </label>
        <button className="primary" disabled={!agreed} onClick={() => setStarted(true)}>
          I am ready to begin
        </button>
      </div>
    );

  if (submitted) {
    const attempted = Object.keys(answers).length;
    const percent = Math.round((correct / questions.length) * 100);
    return (
      <div className="test-results" ref={top}>
        {percent >= 80 && <Confetti />}
        <div className="test-card test-score" role="status">
          <strong>
            {correct} / {questions.length}
          </strong>
          <span className="test-marks">
            NEET-PG marking: <strong>{correct * 4 - (attempted - correct)}</strong> /{" "}
            {questions.length * 4} (+4 correct, −1 wrong)
          </span>
          {grandRank && (
            <span className="test-rank">
              Rank {grandRank.rank} of {grandRank.takers} this week · better than{" "}
              {grandRank.percentile}% of takers ·{" "}
              <a href="/test/grand#leaderboard">See the leaderboard</a>
            </span>
          )}
          {saved && (
            <span className="test-rank">
              {saved.percentile !== undefined
                ? `Better than ${saved.percentile}% of tests taken on Med Chapters`
                : "Your rank appears once more readers have taken tests"}
              {" · "}best {saved.best}% over {saved.taken} {saved.taken === 1 ? "test" : "tests"}
            </span>
          )}
          {saveError && <span className="error-text">{saveError}</span>}
          {attempted > correct && (
            <span className="muted">Wrong answers were added to Revision → Missed.</span>
          )}
          <span>
            {percent}% · {attempted} attempted · {attempted - correct} wrong · time used{" "}
            {clock(seconds - left)}
          </span>
          <SubjectBreakdown questions={questions} answers={answers} />
          <div className="test-actions">
            {!grand && (
              <a
                className="primary"
                href="/test"
                onClick={(event) => {
                  // Same subject and size, a fresh set of questions.
                  event.preventDefault();
                  const url = new URL(location.href);
                  url.searchParams.delete("seed");
                  location.assign(url.pathname + url.search);
                }}
              >
                New test
              </a>
            )}
            <a className="secondary" href="/progress">
              Your weak areas
            </a>
            {!premium && (
              <a className="secondary" href="/premium">
                <Crown size={15} aria-hidden="true" /> Full tests with Premium
              </a>
            )}
          </div>
          <ShareButtons
            url="/test"
            text={`I scored ${correct}/${questions.length} (${correct * 4 - (attempted - correct)} marks) on a Med Chapters mock test. Try one:`}
          />
        </div>
        <ol className="test-review">
          {questions.map((q, index) => {
            const chosen = answers[index];
            const right = chosen === q.answer;
            return (
              <li key={index} className={right ? "right" : "wrong"}>
                <p className="test-review-head">
                  {right ? (
                    <Check size={16} aria-label="Correct" />
                  ) : (
                    <X size={16} aria-label="Wrong" />
                  )}
                  <span>
                    {index + 1}. {clean(q.question)}
                  </span>
                </p>
                {chosen !== undefined && !right && (
                  <p className="muted">Your answer: {clean(q.options[chosen])}</p>
                )}
                {chosen === undefined && <p className="muted">Not answered</p>}
                <p>
                  <strong>Answer: {clean(q.options[q.answer])}</strong>
                </p>
                <p>{clean(q.explanations[q.answer])}</p>
                <p className="muted">
                  Takeaway: {clean(q.takeaway)} · <a href={"/topic/" + q.slug}>{q.chapter}</a>
                </p>
                <FlagQuestion
                  slug={q.slug}
                  index={q.index}
                  initial={flags.includes(q.slug + "#" + q.index)}
                />
              </li>
            );
          })}
        </ol>
      </div>
    );
  }

  const q = questions[current];
  return (
    <div className="exam" role="application" aria-label="Mock test">
      <header className="exam-head">
        <div className="exam-title">
          <strong>{grand ? "Med Chapters Grand Test" : "Med Chapters Mock Test"}</strong>
          <span>Computer-based test practice</span>
        </div>
        <div className="exam-candidate">
          <span className="exam-photo" aria-hidden="true">
            <UserRound size={26} />
          </span>
          <div>
            <span>Candidate Name</span>
            <strong>{candidate}</strong>
          </div>
          <div className="exam-time">
            <span>Time Left</span>
            <strong className={left < 300 ? "low" : undefined}>{clock(left)}</strong>
          </div>
        </div>
      </header>

      <div className="exam-body">
        <section className="exam-question" aria-label={"Question " + (current + 1)}>
          <div className="exam-qbar">
            <strong>Question No. {current + 1}</strong>
            <span>Single correct · +4 / −1</span>
          </div>
          <div className="exam-qtext">
            {q.case && <p className="exam-case">{clean(q.case)}</p>}
            {q.image && <img className="question-image" src={q.image} alt="Question image" />}
            <p className="exam-stem">{clean(q.question)}</p>
            <div className="exam-options" role="radiogroup" aria-label="Options">
              {q.options.map((option, index) => (
                <label key={index} className="exam-option">
                  <input
                    type="radio"
                    name={"q" + current}
                    checked={selected === index}
                    onChange={() => setSelected(index)}
                  />
                  <span>
                    {index + 1}) {clean(option)}
                  </span>
                </label>
              ))}
            </div>
          </div>
          <div className="exam-actions">
            <div>
              <button className="exam-btn mark" onClick={() => save(true)}>
                Mark for Review &amp; Next
              </button>
              <button className="exam-btn" onClick={clear}>
                Clear Response
              </button>
            </div>
            <button className="exam-btn save" onClick={() => save(false)}>
              Save &amp; Next
            </button>
          </div>
          <div className="exam-actions exam-move">
            <div>
              <button
                className="exam-btn"
                disabled={current === 0}
                onClick={() => open(current - 1)}
              >
                &lt;&lt; Back
              </button>
              <button
                className="exam-btn"
                disabled={current + 1 === questions.length}
                onClick={() => open(current + 1)}
              >
                Next &gt;&gt;
              </button>
            </div>
            <button className="exam-btn submit" onClick={() => setConfirming(true)}>
              Submit
            </button>
          </div>
        </section>

        <aside className="exam-side" aria-label="Question palette">
          <ul className="exam-legend compact">
            {legend.map((item) => (
              <li key={item.status}>
                <span className={"exam-badge " + item.status}>{counts[item.status]}</span>
                {item.label}
              </li>
            ))}
          </ul>
          <p className="exam-section">Section: {questions.length} questions</p>
          <div className="exam-palette">
            {questions.map((_, index) => (
              <button
                key={index}
                className={"exam-badge " + status(index)}
                aria-current={index === current ? "true" : undefined}
                aria-label={`Question ${index + 1}, ${legend.find((item) => item.status === status(index))?.label}`}
                onClick={() => open(index)}
              >
                {index + 1}
              </button>
            ))}
          </div>
        </aside>
      </div>

      {confirming && (
        <div className="exam-modal" role="dialog" aria-modal="true" aria-labelledby="exam-confirm">
          <div className="exam-modal-card">
            <h2 id="exam-confirm">Exam summary</h2>
            <table>
              <thead>
                <tr>
                  <th>Total</th>
                  <th>Answered</th>
                  <th>Not Answered</th>
                  <th>Marked for Review</th>
                  <th>Not Visited</th>
                </tr>
              </thead>
              <tbody>
                <tr>
                  <td>{questions.length}</td>
                  <td>{counts.answered + counts["answered-marked"]}</td>
                  <td>{counts["not-answered"]}</td>
                  <td>{counts.marked + counts["answered-marked"]}</td>
                  <td>{counts["not-visited"]}</td>
                </tr>
              </tbody>
            </table>
            <p>Are you sure you want to submit? You cannot change answers afterwards.</p>
            <div className="button-row">
              <button className="exam-btn save" onClick={() => setSubmitted(true)}>
                Yes, submit
              </button>
              <button className="exam-btn" onClick={() => setConfirming(false)}>
                No, go back
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

/** After a test: correct answers per subject, weakest first. */
export function SubjectBreakdown({
  questions,
  answers,
}: {
  questions: TestQuestion[];
  answers: Record<number, number>;
}) {
  const bySubject = new Map<string, { right: number; total: number }>();
  questions.forEach((q, index) => {
    const tally = bySubject.get(q.subject) ?? { right: 0, total: 0 };
    tally.total++;
    if (answers[index] === q.answer) tally.right++;
    bySubject.set(q.subject, tally);
  });
  if (bySubject.size < 2) return null;
  const rows = [...bySubject].sort((a, b) => a[1].right / a[1].total - b[1].right / b[1].total);
  return (
    <table className="subject-breakdown">
      <caption>By subject (weakest first)</caption>
      <tbody>
        {rows.map(([name, tally]) => {
          const percent = Math.round((tally.right / tally.total) * 100);
          return (
            <tr key={name}>
              <th scope="row">{name}</th>
              <td>
                {tally.right}/{tally.total}
              </td>
              <td className={percent < 50 ? "low" : ""}>{percent}%</td>
            </tr>
          );
        })}
      </tbody>
    </table>
  );
}
