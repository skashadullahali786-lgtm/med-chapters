"use client";

import { useEffect, useState } from "react";
import { DatabaseBackup, Download } from "lucide-react";
import { message, post, request } from "@/lib/client";

type List = { keep: number; backups: { date: string; bytes: number }[] };
const tables = [
  "manifest",
  "articles",
  "revisions",
  "readers",
  "payments",
  "progress",
  "attempts",
  "cards",
  "mistakes",
  "corrections",
  "sources",
  "media",
  "reader_passwords",
  "reader_settings",
  "coupons",
  "grand_results",
  "chapter_reads",
];
const size = (bytes: number) =>
  bytes > 1_048_576
    ? (bytes / 1_048_576).toFixed(1) + " MB"
    : Math.max(1, Math.round(bytes / 1024)) + " KB";
const day = (date: string) =>
  new Date(date + "T12:00:00Z").toLocaleDateString("en-IN", {
    day: "numeric",
    month: "short",
    year: "numeric",
  });

/** Dashboard: weekly database backups in private storage, with "Back up now" and downloads. */
export default function Backups({ notify }: { notify: (text: string) => void }) {
  const [list, setList] = useState<List | null>(null);
  const [busy, setBusy] = useState(false);
  const [file, setFile] = useState("manifest");
  const load = () =>
    request<List>("/api/owner/backups").then(setList, (error) => notify(message(error)));
  useEffect(() => {
    void load();
    // Loads once.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  return (
    <section className="backups">
      <h2>
        <DatabaseBackup size={18} aria-hidden="true" /> Weekly backups
      </h2>
      <p className="muted">
        Every Sunday at 08:00 the whole database is copied to your private storage. The last{" "}
        {list?.keep ?? 12} weeks are kept; older copies are removed automatically. Photos are
        already stored there and are not duplicated.
      </p>
      <div className="backups-row">
        <button
          type="button"
          className="secondary"
          disabled={busy}
          onClick={async () => {
            setBusy(true);
            try {
              const result = await post<{ date: string; tables: number }>("/api/owner/backups", {});
              notify(`Backup saved for ${result.date} (${result.tables} tables).`);
              await load();
            } catch (error) {
              notify(message(error));
            } finally {
              setBusy(false);
            }
          }}
        >
          {busy ? "Backing up…" : "Back up now"}
        </button>
        <button
          type="button"
          className="secondary"
          disabled={busy}
          onClick={async () => {
            try {
              const result = await post<{ message: string }>("/api/owner/test-alert", {});
              notify(result.message);
            } catch (error) {
              notify(message(error));
            }
          }}
        >
          Send test alert
        </button>
        <label>
          File to download
          <select value={file} onChange={(event) => setFile(event.target.value)}>
            {tables.map((name) => (
              <option key={name}>{name}</option>
            ))}
          </select>
        </label>
      </div>
      {list && list.backups.length ? (
        <ul className="backups-list">
          {list.backups.map((backup) => (
            <li key={backup.date}>
              <span>{day(backup.date)}</span>
              <span className="muted">{size(backup.bytes)}</span>
              <a href={`/api/owner/backups?date=${backup.date}&file=${file}`} download>
                <Download size={14} aria-hidden="true" /> {file}.json
              </a>
            </li>
          ))}
        </ul>
      ) : (
        <p className="muted">
          No backups yet. The first one runs on Sunday, or press “Back up now”.
        </p>
      )}
    </section>
  );
}
