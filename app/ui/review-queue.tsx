"use client";
import { useCallback, useEffect, useState } from "react";
import type { Article } from "@/lib/content";
import { post, request, message } from "@/lib/client";
type Correction = {
  id: string;
  slug: string;
  message: string;
  status: string;
  createdAt: string;
  resolution?: string;
  resolvedAt?: string;
};
export default function ReviewQueue({
  articles,
  onEdit,
  onPreview,
  notify,
}: {
  articles: Article[];
  onEdit: (article: Article) => void;
  onPreview: (article: Article) => void;
  notify: (text: string) => void;
}) {
  const [reports, setReports] = useState<Correction[]>([]);
  const [resolutions, setResolutions] = useState<Record<string, string>>({});
  const [busy, setBusy] = useState("");
  const [error, setError] = useState("");
  const loadReports = useCallback(
    () =>
      request<Correction[]>("/api/corrections").then(
        (rows) => {
          setReports(rows);
          setError("");
        },
        (failure) => setError(message(failure)),
      ),
    [],
  );
  async function load() {
    await loadReports();
  }
  useEffect(() => {
    void loadReports();
  }, [loadReports]);
  const today = new Date().toISOString().slice(0, 10);
  const due = articles.filter(
    (article) =>
      article.status === "review" ||
      (article.status === "published" && article.reviewDueAt && article.reviewDueAt <= today),
  );
  async function resolve(id: string) {
    setBusy(id);
    try {
      await post("/api/corrections", { action: "resolve", id, resolution: resolutions[id] || "" });
      await load();
      notify("Correction resolved.");
    } catch (failure) {
      notify(message(failure));
    } finally {
      setBusy("");
    }
  }
  return (
    <section aria-label="Medical review queue">
      <h2>Review queue</h2>
      {due.length ? (
        due.map((article) => (
          <div className="review-row" key={article.id}>
            <div>
              <strong>{article.title}</strong>
              <p>
                {article.status === "review" ? "Awaiting approval" : "Review due"}
                {article.assignedReviewer ? " · " + article.assignedReviewer : ""}
              </p>
              {article.reviewedAt && (
                <p>
                  Last approved: {new Date(article.reviewedAt).toLocaleDateString()} ·{" "}
                  {article.reviewer}
                </p>
              )}
            </div>
            <div className="button-row">
              <button className="secondary" onClick={() => onPreview(article)}>
                Read
              </button>
              <button className="primary" onClick={() => onEdit(article)}>
                Review
              </button>
            </div>
          </div>
        ))
      ) : (
        <p className="empty">No articles awaiting review.</p>
      )}
      <h2>Corrections</h2>
      {error && (
        <div role="alert" className="error-banner">
          {error}
          <button onClick={() => void load()}>Retry</button>
        </div>
      )}
      {reports.length
        ? reports.map((report) => (
            <article className="correction-card" key={report.id}>
              <div className="section-toolbar">
                <a href={"/topic/" + report.slug}>
                  {articles.find((article) => article.slug === report.slug)?.title || report.slug}
                </a>
                <span className="badge">{report.status}</span>
              </div>
              <p>{report.message}</p>
              {report.status === "open" ? (
                <>
                  <label>
                    Resolution
                    <textarea
                      value={resolutions[report.id] || ""}
                      onChange={(event) =>
                        setResolutions({ ...resolutions, [report.id]: event.target.value })
                      }
                    />
                  </label>
                  <button
                    className="secondary"
                    disabled={busy === report.id || (resolutions[report.id] || "").length < 5}
                    onClick={() => void resolve(report.id)}
                  >
                    Resolve
                  </button>
                </>
              ) : (
                <p>{report.resolution}</p>
              )}
            </article>
          ))
        : !error && <p className="empty">No correction reports.</p>}
    </section>
  );
}
