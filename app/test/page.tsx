import { Crown, Images, Lock, Timer, Trophy } from "lucide-react";
import { brandName } from "@/lib/brand";
import { publishedLibrary } from "@/lib/server-article";
import { redirect } from "next/navigation";
import {
  testModes,
  type TestMode,
  buildTest,
  newSeed,
  freeTestSize,
  secondsPerQuestion,
  testSizes,
  testStyles,
  type TestStyle,
  grandWeek,
} from "@/lib/mock-test";
import { hasPremium } from "@/lib/plans";
import { customPool, flaggedQuestions, testHistory } from "@/lib/test-history";
import { getViewer, summarize } from "@/app/viewer";
import SiteHeader from "@/app/ui/site-header";
import SiteFooter from "@/app/ui/site-footer";
import MockTest from "@/app/ui/mock-test";
import TutorTest from "@/app/ui/tutor-test";
export const dynamic = "force-dynamic";
export const metadata = {
  title: `Mock test · ${brandName}`,
  description:
    "Timed, exam-style mock tests built from every Med Chapters chapter, with answers and explanations.",
  alternates: { canonical: "/test" },
};

type SearchParams = Record<string, string | string[] | undefined>;
const first = (value: string | string[] | undefined) => (Array.isArray(value) ? value[0] : value);
const all = (value: string | string[] | undefined) =>
  Array.isArray(value) ? value : value ? [value] : [];

export default async function TestPage({ searchParams }: { searchParams: Promise<SearchParams> }) {
  const params = await searchParams;
  const seed = Number(first(params.seed));
  // Each test has its own seed in the URL, so the page renders the same questions every time.
  if (!Number.isSafeInteger(seed) || seed < 1) {
    const query = new URLSearchParams();
    for (const key of ["subject", "chapter", "count", "mode", "style"])
      for (const value of all(params[key])) if (value) query.append(key, value);
    query.set("seed", String(newSeed()));
    redirect("/test?" + query.toString());
  }
  const viewer = await getViewer();
  const summary = summarize(viewer);
  const library = await publishedLibrary();
  const subjects = [...new Set(library.map((article) => article.subject))];
  const chosenSubjects = subjects.filter((item) => all(params.subject).includes(item));
  const chapter = library.find(
    (article) =>
      article.slug === first(params.chapter) &&
      (!chosenSubjects.length || chosenSubjects.includes(article.subject)),
  );
  const style: TestStyle = first(params.style) === "tutor" ? "tutor" : "timed";
  const premium = hasPremium(viewer.tier);
  const total = library.reduce((sum, article) => sum + article.mcqs.length, 0);
  const requested = first(params.mode) as TestMode | undefined;
  // Custom tests (wrong answers, untried questions) are Premium.
  const mode: TestMode = premium && requested && requested in testModes ? requested : "all";
  const pool = viewer.id && mode !== "all" ? await customPool(viewer.id, library, mode) : {};
  const questions = buildTest(library, viewer.tier, {
    subjects: chosenSubjects,
    chapter: chapter?.slug,
    count: Number(first(params.count)),
    seed,
    ...pool,
  });
  const history = viewer.id ? (await testHistory(viewer.id)).slice(0, 5) : [];
  const flags = viewer.id ? await flaggedQuestions(viewer.id) : [];
  const label = (chapter ? chapter.title : chosenSubjects.join(", ")).slice(0, 100);

  return (
    <div className="app">
      <SiteHeader viewer={summary} current="test" />
      <main className="content test-page" id="main">
        <header className="test-intro">
          <p className="eyebrow">
            <Timer size={15} aria-hidden="true" /> Exam mode
          </p>
          <h1>Mock test</h1>
          <p className="muted">
            Random questions from across the library, {secondsPerQuestion} seconds each. Answers and
            explanations appear when you submit, like the real exam.
          </p>
        </header>

        <a className="grand-card" href="/test/grand">
          <Trophy size={22} aria-hidden="true" />
          <span>
            <strong>Weekly grand test · {grandWeek().replace("-W", " · week ")}</strong>
            <span className="muted">
              50 questions, the same for everyone this week. See your rank and percentile.
            </span>
          </span>
        </a>

        <a className="grand-card" href="/test/images">
          <Images size={22} aria-hidden="true" />
          <span>
            <strong>Image quiz · spot diagnosis</strong>
            <span className="muted">Name the structure or finding in photos from the notes.</span>
          </span>
        </a>

        {premium ? (
          <form className="test-setup test-builder" method="get" action="/test">
            <label>
              Test type
              <select name="mode" defaultValue={mode}>
                {Object.entries(testModes).map(([value, text]) => (
                  <option key={value} value={value}>
                    {text}
                    {value === "flagged" ? ` (${flags.length})` : ""}
                  </option>
                ))}
              </select>
            </label>
            <label>
              Style
              <select name="style" defaultValue={style}>
                {Object.entries(testStyles).map(([value, text]) => (
                  <option key={value} value={value}>
                    {text}
                  </option>
                ))}
              </select>
            </label>
            <label>
              Questions
              <select
                name="count"
                defaultValue={String(
                  testSizes.find((size) => size === Number(first(params.count))) ?? 20,
                )}
              >
                {testSizes.map((size) => (
                  <option key={size} value={size}>
                    {size}
                  </option>
                ))}
              </select>
            </label>
            <label>
              One chapter (optional)
              <select name="chapter" defaultValue={chapter?.slug ?? ""}>
                <option value="">Any chapter</option>
                {subjects.map((name) => (
                  <optgroup key={name} label={name}>
                    {library
                      .filter((article) => article.subject === name && article.mcqs.length)
                      .map((article) => (
                        <option key={article.slug} value={article.slug}>
                          {article.title}
                        </option>
                      ))}
                  </optgroup>
                ))}
              </select>
            </label>
            <fieldset className="test-subjects">
              <legend>Subjects (none ticked = all)</legend>
              {subjects.map((name) => (
                <label key={name} className="checkbox-label">
                  <input
                    type="checkbox"
                    name="subject"
                    value={name}
                    defaultChecked={chosenSubjects.includes(name)}
                  />
                  {name}
                </label>
              ))}
            </fieldset>
            <div className="test-builder-go">
              <button className="primary" type="submit">
                Build my test
              </button>
              <span className="muted">{total} questions in the bank</span>
            </div>
          </form>
        ) : viewer.kind !== "visitor" ? (
          <aside className="lock-notice premium">
            <Crown size={20} aria-hidden="true" />
            <div>
              <strong>Free sampler: {freeTestSize} questions</strong>
              <p>
                Premium builds full tests of up to 50 questions from all {total} questions in the
                bank, by subject, with a timer and full explanations.
              </p>
              <a className="primary" href="/premium">
                See Premium · from ₹49
              </a>
            </div>
          </aside>
        ) : null}

        {viewer.kind === "visitor" ? (
          <div className="lock-teaser practice">
            <div className="lock-teaser-glimpse" aria-hidden="true" inert>
              {[0, 1].map((index) => (
                <div className="lock-teaser-question" key={index}>
                  <p>Question {index + 1} of 20 · 00:59</p>
                  <span />
                  <span />
                  <span />
                  <span />
                </div>
              ))}
            </div>
            <aside className="lock-notice" aria-label="Locked content">
              <Lock size={20} aria-hidden="true" />
              <div>
                <strong>Sign in free to take a mock test</strong>
                <p>
                  Free accounts get a {freeTestSize}-question sampler. Premium unlocks full tests
                  from all {total} questions.
                </p>
                <a className="primary" href="/signin?return_to=%2Ftest">
                  Sign in free — 10 seconds
                </a>
              </div>
            </aside>
          </div>
        ) : questions.length ? (
          style === "tutor" ? (
            <TutorTest key={seed} questions={questions} mode={mode} subject={label} flags={flags} />
          ) : (
            <MockTest
              key={seed}
              questions={questions}
              premium={premium}
              mode={mode}
              subject={label}
              flags={flags}
              candidate={summary.name || "Candidate"}
              seconds={questions.length * secondsPerQuestion}
            />
          )
        ) : (
          <p className="empty">
            {mode === "mistakes"
              ? "No wrong answers to practise. Well done!"
              : mode === "new"
                ? "You have tried every question here."
                : mode === "flagged"
                  ? "No flagged questions yet. Tap “Review later” on any question after a test."
                  : "No questions yet for this subject."}
          </p>
        )}
        {history.length > 0 && (
          <section className="test-history" aria-labelledby="history-title">
            <h2 id="history-title">Your recent tests</h2>
            <table>
              <thead>
                <tr>
                  <th>Date</th>
                  <th>Type</th>
                  <th>Score</th>
                  <th>Marks</th>
                </tr>
              </thead>
              <tbody>
                {history.map((result) => (
                  <tr key={result.at}>
                    <td>
                      {new Date(result.at).toLocaleDateString("en-IN", {
                        timeZone: "Asia/Kolkata",
                        day: "numeric",
                        month: "short",
                      })}
                    </td>
                    <td>
                      {testModes[result.mode]}
                      {result.subject ? " · " + result.subject : ""}
                    </td>
                    <td>
                      {result.correct}/{result.total} ({result.percent}%)
                    </td>
                    <td>
                      {result.marks}/{result.total * 4}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
            <a href="/progress">See your full progress →</a>
          </section>
        )}
      </main>
      <SiteFooter />
    </div>
  );
}
