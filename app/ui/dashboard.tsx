"use client";

import { useEffect, useState } from "react";
import { message, request } from "@/lib/client";
import Backups from "./backups";

type Stats = {
  readers: {
    total: number;
    new7: number;
    new30: number;
    providers: Record<string, number>;
    weeks: { label: string; count: number }[];
  };
  premium: { active: number; paying: number; onTrial: number; trialsStarted: number };
  revenue: {
    thisMonth: number;
    lastMonth: number;
    total: number;
    paymentsThisMonth: number;
    refunded: number;
    coupons: Record<string, number>;
  };
  grandTakers: number;
  chapters: {
    slug: string;
    title: string;
    views: number;
    depth: number | null;
    finished: number | null;
  }[];
  leastFinished: { slug: string; title: string; views: number; finished: number | null }[];
  weakQuestions: {
    slug: string;
    chapter: string;
    question: string;
    answers: number;
    percent: number;
  }[];
};

const rupees = (value: number) => "₹" + value.toLocaleString("en-IN");
const providerName: Record<string, string> = { google: "Google", password: "Email", local: "Test" };

/** Manage → Dashboard: readers, Premium, revenue, what is read and what is answered wrongly. */
export default function Dashboard({ notify }: { notify: (text: string) => void }) {
  const [stats, setStats] = useState<Stats | null>(null);
  useEffect(() => {
    request<Stats>("/api/owner/stats").then(setStats, (error) => notify(message(error)));
    // Loads once when the tab opens.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  if (!stats) return <p className="muted">Loading the numbers…</p>;
  const peak = Math.max(1, ...stats.readers.weeks.map((week) => week.count));
  return (
    <section className="dashboard" aria-label="Owner dashboard">
      <div className="dash-tiles">
        <div>
          <span>Readers</span>
          <strong>{stats.readers.total}</strong>
          <small>
            +{stats.readers.new7} this week · +{stats.readers.new30} in 30 days
          </small>
        </div>
        <div>
          <span>Premium now</span>
          <strong>{stats.premium.active}</strong>
          <small>
            {stats.premium.paying} paying · {stats.premium.onTrial} on trial
          </small>
        </div>
        <div>
          <span>Revenue this month</span>
          <strong>{rupees(stats.revenue.thisMonth)}</strong>
          <small>
            {stats.revenue.paymentsThisMonth} payments · last month{" "}
            {rupees(stats.revenue.lastMonth)}
          </small>
        </div>
        <div>
          <span>All-time revenue</span>
          <strong>{rupees(stats.revenue.total)}</strong>
          <small>
            {stats.revenue.refunded} refunded · {stats.grandTakers} took this week’s grand test
          </small>
        </div>
      </div>

      <div className="dash-grid">
        <section>
          <h2>New readers per week</h2>
          <div className="dash-bars" role="img" aria-label="New readers per week, last 8 weeks">
            {stats.readers.weeks.map((week) => (
              <div key={week.label}>
                <span style={{ height: (week.count / peak) * 100 + "%" }} />
                <b>{week.count}</b>
                <small>{week.label}</small>
              </div>
            ))}
          </div>
          <p className="muted">
            Sign-in method:{" "}
            {Object.entries(stats.readers.providers)
              .map(([name, count]) => `${providerName[name] ?? name} ${count}`)
              .join(" · ") || "none yet"}
            {Object.keys(stats.revenue.coupons).length > 0 &&
              " · Codes used: " +
                Object.entries(stats.revenue.coupons)
                  .map(([code, count]) => `${code.replace(/^ref:/, "referral ")} ×${count}`)
                  .join(", ")}
          </p>
        </section>
        <section>
          <h2>Most-read chapters (30 days)</h2>
          {stats.chapters.length ? (
            <table className="dash-table">
              <thead>
                <tr>
                  <th>Chapter</th>
                  <th>Views</th>
                  <th>Read to</th>
                  <th>Finished</th>
                </tr>
              </thead>
              <tbody>
                {stats.chapters.map((chapter) => (
                  <tr key={chapter.slug}>
                    <td>
                      <a href={"/topic/" + chapter.slug}>{chapter.title}</a>
                    </td>
                    <td>{chapter.views}</td>
                    <td>{chapter.depth === null ? "–" : chapter.depth + "%"}</td>
                    <td>{chapter.finished === null ? "–" : chapter.finished + "%"}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          ) : (
            <p className="muted">Reading numbers appear here as readers open chapters.</p>
          )}
          {stats.leastFinished.length > 0 && (
            <p className="muted">
              Readers stop early in:{" "}
              {stats.leastFinished
                .map((chapter) => `${chapter.title} (${chapter.finished}% finish)`)
                .join(", ")}
            </p>
          )}
        </section>
      </div>

      <section>
        <h2>Questions most often answered wrongly</h2>
        {stats.weakQuestions.length ? (
          <ol className="dash-weak">
            {stats.weakQuestions.map((question) => (
              <li key={question.slug + question.question}>
                <span>
                  {question.question}
                  <small className="muted">
                    {" "}
                    · <a href={"/topic/" + question.slug + "#practice"}>{question.chapter}</a>
                  </small>
                </span>
                <strong className={question.percent < 40 ? "low" : ""}>
                  {question.percent}% of {question.answers}
                </strong>
              </li>
            ))}
          </ol>
        ) : (
          <p className="muted">Shown once questions have at least 5 answers each.</p>
        )}
        <p className="muted">
          A very low score can mean a hard question, an unclear stem or a wrong answer key — worth a
          second look.
        </p>
      </section>
      <Backups notify={notify} />
    </section>
  );
}
