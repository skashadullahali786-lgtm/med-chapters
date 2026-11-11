import { Lock, StickyNote } from "lucide-react";
import { brandName } from "@/lib/brand";
import { readRecord } from "@/lib/reader-records";
import type { NotesRecord } from "@/lib/reader-notes";
import { getViewer, summarize } from "@/app/viewer";
import SiteHeader from "@/app/ui/site-header";
import SiteFooter from "@/app/ui/site-footer";
import PrintButton from "@/app/ui/print-button";
export const dynamic = "force-dynamic";
export const metadata = { title: `My notes · ${brandName}`, robots: { index: false } };

const day = (iso: string) =>
  new Date(iso).toLocaleDateString("en-IN", {
    timeZone: "Asia/Kolkata",
    day: "numeric",
    month: "short",
    year: "numeric",
  });

/** Every highlight and note the reader saved, by chapter, ready to print or save as PDF. */
export default async function NotesPage() {
  const viewer = await getViewer();
  const summary = summarize(viewer);
  const notes = viewer.id ? ((await readRecord<NotesRecord>(viewer.id, "~notes")) ?? {}) : {};
  const chapters = Object.entries(notes).sort((a, b) =>
    b[1].updatedAt.localeCompare(a[1].updatedAt),
  );
  const count = chapters.reduce((sum, [, chapter]) => sum + chapter.items.length, 0);
  return (
    <div className="app">
      <SiteHeader viewer={summary} />
      <main className="content notes-page" id="main">
        <header className="notes-head">
          <h1>
            <StickyNote size={22} aria-hidden="true" /> My notes
          </h1>
          {count > 0 && (
            <>
              <p className="muted">
                {count} highlight{count === 1 ? "" : "s"} in {chapters.length} chapter
                {chapters.length === 1 ? "" : "s"}. Select text in any chapter, then tap the
                highlighter or the note button to add more.
              </p>
              <PrintButton />
            </>
          )}
        </header>
        {!viewer.id ? (
          <aside className="lock-notice">
            <Lock size={20} aria-hidden="true" />
            <div>
              <strong>Sign in to keep your notes</strong>
              <p>Highlights and notes are saved to your account and shown here.</p>
              <a className="primary" href="/signin?return_to=%2Fnotes">
                Sign in free
              </a>
            </div>
          </aside>
        ) : count === 0 ? (
          <p className="empty">
            No notes yet. In any chapter, select a line and tap the highlighter or the note button.
          </p>
        ) : (
          chapters.map(([slug, chapter]) => (
            <section key={slug} className="notes-chapter">
              <h2>
                <a href={"/topic/" + slug}>{chapter.title}</a>
                <span className="muted"> · {day(chapter.updatedAt)}</span>
              </h2>
              <ul>
                {chapter.items
                  .slice()
                  .sort((a, b) => a.start - b.start)
                  .map((item) => (
                    <li key={item.start + ":" + item.end}>
                      {item.text && <blockquote>{item.text}</blockquote>}
                      {item.note && <p>{item.note}</p>}
                    </li>
                  ))}
              </ul>
            </section>
          ))
        )}
      </main>
      <SiteFooter />
    </div>
  );
}
