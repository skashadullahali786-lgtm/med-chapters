import { Crown, Lock, Trophy } from "lucide-react";
import { brandName } from "@/lib/brand";
import { publishedLibrary } from "@/lib/server-article";
import { hasPremium } from "@/lib/plans";
import { grandSize, grandTest, grandWeek, secondsPerQuestion } from "@/lib/mock-test";
import { leaderboard, rankOf } from "@/lib/grand-test";
import { flaggedQuestions } from "@/lib/test-history";
import { getViewer, summarize } from "@/app/viewer";
import SiteHeader from "@/app/ui/site-header";
import SiteFooter from "@/app/ui/site-footer";
import MockTest from "@/app/ui/mock-test";
export const dynamic = "force-dynamic";
export const metadata = {
  title: `Weekly grand test · ${brandName}`,
  description: "A 50-question NEET-PG style grand test every week, with your rank and percentile.",
  alternates: { canonical: "/test/grand" },
};

const lastWeek = () => grandWeek(new Date(Date.now() - 7 * 86_400_000));
const minutes = (seconds: number) => Math.round(seconds / 60) + " min";

function Board({
  title,
  rows,
  me,
}: {
  title: string;
  rows: Awaited<ReturnType<typeof leaderboard>>;
  me?: string;
}) {
  return (
    <section className="grand-board">
      <h2>{title}</h2>
      {rows.length ? (
        <ol>
          {rows.map((row, index) => (
            <li key={row.readerId} className={row.readerId === me ? "me" : ""}>
              <span className="grand-place">{index + 1}</span>
              <span>{row.name}</span>
              <strong>{row.marks}</strong>
              <span className="muted">
                {row.correct}/{row.total} · {minutes(row.seconds)}
              </span>
            </li>
          ))}
        </ol>
      ) : (
        <p className="muted">No one has taken it yet. Be the first.</p>
      )}
    </section>
  );
}

/** The weekly grand test: same 50 questions for every reader, one attempt, public rank. */
export default async function GrandTest() {
  const viewer = await getViewer();
  const summary = summarize(viewer);
  const week = grandWeek();
  const readerId = viewer.kind === "reader" && viewer.id ? viewer.id.replace(/^reader:/, "") : "";
  const [library, board, previous, mine] = await Promise.all([
    publishedLibrary(),
    leaderboard(week),
    leaderboard(lastWeek()),
    readerId ? rankOf(week, readerId) : null,
  ]);
  const premium = hasPremium(viewer.tier);
  const questions = grandTest(library, week);
  const flags = viewer.id ? await flaggedQuestions(viewer.id) : [];
  return (
    <div className="app">
      <SiteHeader viewer={summary} current="test" />
      <main className="content test-page" id="main">
        <header className="test-intro">
          <p className="eyebrow">
            <Trophy size={15} aria-hidden="true" /> Grand test · {week.replace("-W", " · week ")}
          </p>
          <h1>Weekly grand test</h1>
          <p className="muted">
            {Math.min(grandSize, questions.length)} questions from every subject, the same for
            everyone this week, {secondsPerQuestion} seconds each. One attempt. NEET-PG marking (+4,
            −1). A new test starts every Monday.
          </p>
        </header>

        {mine ? (
          <div className="test-card test-score" role="status">
            <strong>
              Rank {mine.rank} of {mine.takers}
            </strong>
            <span className="test-marks">
              {mine.result.marks} marks · {mine.result.correct}/{mine.result.total} correct · better
              than {mine.percentile}% of takers
            </span>
            <span className="muted">
              You have taken this week’s test. Come back on Monday for the next one.
            </span>
          </div>
        ) : viewer.kind === "visitor" ? (
          <aside className="lock-notice">
            <Lock size={20} aria-hidden="true" />
            <div>
              <strong>Sign in to take the grand test</strong>
              <p>See where you stand against other NEET-PG and INI-CET aspirants each week.</p>
              <a className="primary" href="/signin?return_to=%2Ftest%2Fgrand">
                Sign in free
              </a>
            </div>
          </aside>
        ) : !premium ? (
          <aside className="lock-notice premium">
            <Crown size={20} aria-hidden="true" />
            <div>
              <strong>The weekly grand test is part of Premium</strong>
              <p>A full-length test every week with your rank, percentile and explanations.</p>
              <a className="primary" href="/premium">
                See Premium · from ₹49
              </a>
            </div>
          </aside>
        ) : questions.length >= 10 ? (
          <MockTest
            questions={questions}
            premium
            mode="all"
            subject="Grand test"
            grand={week}
            flags={flags}
            candidate={summary.name || "Candidate"}
            seconds={questions.length * secondsPerQuestion}
          />
        ) : (
          <p className="empty">The grand test opens once the library has more questions.</p>
        )}

        <div className="grand-boards" id="leaderboard">
          <Board title="This week’s top 10" rows={board} me={readerId} />
          <Board title="Last week’s top 10" rows={previous} me={readerId} />
        </div>
        <p className="muted grand-note">Leaderboards show first names and an initial only.</p>
      </main>
      <SiteFooter />
    </div>
  );
}
