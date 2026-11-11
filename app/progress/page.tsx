import { eq } from "drizzle-orm";
import { BarChart3, Crown, Flame, Lock, Target, Timer, TrendingDown } from "lucide-react";
import { getDb } from "@/db";
import { attempts, progress } from "@/db/schema";
import { brandName } from "@/lib/brand";
import { publishedLibrary } from "@/lib/server-article";
import { hasPremium } from "@/lib/plans";
import { readRecord } from "@/lib/reader-records";
import { istDay, streak, type DailyRecord } from "@/lib/daily";
import { testHistory } from "@/lib/test-history";
import { testModes } from "@/lib/mock-test";
import { getViewer, summarize } from "@/app/viewer";
import SiteHeader from "@/app/ui/site-header";
import SiteFooter from "@/app/ui/site-footer";
import AccountSettings from "@/app/ui/account-settings";
export const dynamic = "force-dynamic";
export const metadata = { title: `Your progress · ${brandName}`, robots: { index: false } };

type Tally = { tried: number; right: number };
const percent = (tally: Tally) => (tally.tried ? Math.round((tally.right / tally.tried) * 100) : 0);

export default async function ProgressPage() {
  const viewer = await getViewer();
  const summary = summarize(viewer);
  if (!viewer.id)
    return (
      <div className="app">
        <SiteHeader viewer={summary} current="progress" />
        <main className="content progress-page" id="main">
          <h1>Your progress</h1>
          <aside className="lock-notice">
            <Lock size={20} aria-hidden="true" />
            <div>
              <strong>Sign in free to track your progress</strong>
              <p>See your accuracy, daily streak, test scores and the topics to revise next.</p>
              <a className="primary" href="/signin?return_to=%2Fprogress">
                Sign in free — 10 seconds
              </a>
            </div>
          </aside>
        </main>
        <SiteFooter />
      </div>
    );

  const owner = viewer.id;
  const db = getDb();
  const [library, tries, rows, daily, tests] = await Promise.all([
    publishedLibrary(),
    db
      .select({ slug: attempts.slug, correct: attempts.correct, key: attempts.questionKey })
      .from(attempts)
      .where(eq(attempts.owner, owner)),
    db.select().from(progress).where(eq(progress.owner, owner)),
    readRecord<DailyRecord>(owner, "~daily"),
    testHistory(owner),
  ]);
  const premium = hasPremium(viewer.tier);
  const bySlug = new Map(library.map((article) => [article.slug, article]));
  const overall: Tally = { tried: 0, right: 0 };
  const subjects = new Map<string, Tally>();
  const chapters = new Map<string, Tally>();
  for (const attempt of tries) {
    const article = bySlug.get(attempt.slug);
    if (!article) continue;
    for (const tally of [
      overall,
      subjects.get(article.subject) ??
        subjects.set(article.subject, { tried: 0, right: 0 }).get(article.subject)!,
      chapters.get(article.slug) ??
        chapters.set(article.slug, { tried: 0, right: 0 }).get(article.slug)!,
    ]) {
      tally.tried++;
      if (attempt.correct) tally.right++;
    }
  }
  const uniqueQuestions = new Set(tries.map((attempt) => attempt.key)).size;
  const totalQuestions = library.reduce((sum, article) => sum + article.mcqs.length, 0);
  const completed = rows.filter(
    (row) => !row.slug.startsWith("~") && bySlug.has(row.slug) && JSON.parse(row.data).completed,
  ).length;
  const weak = [...chapters]
    .filter(([, tally]) => tally.tried >= 2)
    .map(([slug, tally]) => ({ article: bySlug.get(slug)!, tally }))
    .sort((a, b) => percent(a.tally) - percent(b.tally))
    .slice(0, 5);
  const days = streak(daily, istDay());

  return (
    <div className="app">
      <SiteHeader viewer={summary} current="progress" />
      <main className="content progress-page" id="main">
        <h1>Your progress</h1>
        <div className="progress-stats">
          <div>
            <Target size={18} aria-hidden="true" />
            <strong>{percent(overall)}%</strong>
            <span>
              accuracy ({overall.right}/{overall.tried} answers)
            </span>
          </div>
          <div>
            <BarChart3 size={18} aria-hidden="true" />
            <strong>
              {uniqueQuestions}/{totalQuestions}
            </strong>
            <span>questions tried</span>
          </div>
          <div>
            <Flame size={18} aria-hidden="true" />
            <strong>{days}</strong>
            <span>day streak (best {daily?.best ?? 0})</span>
          </div>
          <div>
            <Timer size={18} aria-hidden="true" />
            <strong>{tests.length}</strong>
            <span>
              mock tests{tests.length ? ` · best ${Math.max(...tests.map((t) => t.percent))}%` : ""}
            </span>
          </div>
          <div>
            <Check2 />
            <strong>
              {completed}/{library.length}
            </strong>
            <span>chapters marked done</span>
          </div>
        </div>

        <section className={"progress-premium" + (premium ? "" : " locked")}>
          <div className="progress-grid" aria-hidden={!premium} inert={!premium}>
            <div>
              <h2>Accuracy by subject</h2>
              {premium && subjects.size ? (
                <ul className="progress-bars">
                  {[...subjects].map(([name, tally]) => (
                    <li key={name}>
                      <span>{name}</span>
                      <span className="progress-bar">
                        <span
                          className={percent(tally) < 50 ? "low" : ""}
                          style={{ width: percent(tally) + "%" }}
                        />
                      </span>
                      <span>
                        {percent(tally)}% <span className="muted">({tally.tried})</span>
                      </span>
                    </li>
                  ))}
                </ul>
              ) : premium ? (
                <p className="muted">Answer some questions to see this.</p>
              ) : (
                <ul className="progress-bars">
                  {["Paediatrics", "Medicine", "Surgery"].map((name, index) => (
                    <li key={name}>
                      <span>{name}</span>
                      <span className="progress-bar">
                        <span style={{ width: [72, 48, 61][index] + "%" }} />
                      </span>
                      <span>{[72, 48, 61][index]}%</span>
                    </li>
                  ))}
                </ul>
              )}
            </div>
            <div>
              <h2>
                <TrendingDown size={18} aria-hidden="true" /> Revise these next
              </h2>
              {premium && weak.length ? (
                <ol className="progress-weak">
                  {weak.map(({ article, tally }) => (
                    <li key={article.slug}>
                      <a href={"/topic/" + article.slug}>{article.title}</a>
                      <span className={percent(tally) < 50 ? "low" : "muted"}>
                        {percent(tally)}% of {tally.tried}
                      </span>
                    </li>
                  ))}
                </ol>
              ) : premium ? (
                <p className="muted">Answer a few questions per chapter to find weak topics.</p>
              ) : (
                <ol className="progress-weak">
                  <li>
                    <a>Weak chapter one</a> <span>38%</span>
                  </li>
                  <li>
                    <a>Weak chapter two</a> <span>45%</span>
                  </li>
                </ol>
              )}
              {premium && (
                <a className="secondary progress-cta" href="/test?mode=mistakes&count=20">
                  Test me on my wrong answers
                </a>
              )}
            </div>
          </div>
          {!premium && (
            <aside className="lock-notice premium">
              <Crown size={20} aria-hidden="true" />
              <div>
                <strong>See your weak subjects and chapters with Premium</strong>
                <p>
                  Accuracy by subject, the chapters to revise next, and tests built from your wrong
                  answers.
                </p>
                <a className="primary" href="/premium">
                  See Premium · from ₹49
                </a>
              </div>
            </aside>
          )}
        </section>

        <section className="test-history">
          <h2>Mock test history</h2>
          {tests.length ? (
            <table className="progress-table">
              <thead>
                <tr>
                  <th>Date</th>
                  <th>Type</th>
                  <th>Score</th>
                  <th>Marks</th>
                </tr>
              </thead>
              <tbody>
                {tests.slice(0, 15).map((result) => (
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
          ) : (
            <p className="muted">
              No tests yet. <a href="/test">Take a mock test</a>.
            </p>
          )}
        </section>
        <AccountSettings />
      </main>
      <SiteFooter />
    </div>
  );
}

function Check2() {
  return (
    <svg
      width="18"
      height="18"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      aria-hidden="true"
    >
      <path d="M20 6 9 17l-5-5" />
    </svg>
  );
}
