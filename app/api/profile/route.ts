import { eq } from "drizzle-orm";
import { z } from "zod";
import { getDb } from "@/db";
import {
  attempts,
  cards,
  grandResults,
  mistakes,
  progress,
  readerPasswords,
  readerSettings,
  readers,
} from "@/db/schema";
import { getViewer } from "@/app/viewer";
import { cookieHeader, readerCookie } from "@/lib/reader-session";

const noStore = { "Cache-Control": "private, no-store" };
const sameOrigin = (req: Request) => req.headers.get("origin") === new URL(req.url).origin;

async function reader() {
  const viewer = await getViewer();
  return viewer.kind === "reader" && viewer.id
    ? { viewer, id: viewer.id.replace(/^reader:/, "") }
    : null;
}

/** Change the name shown on the account and the grand-test leaderboard. */
export async function PUT(req: Request) {
  if (!sameOrigin(req)) return new Response("Forbidden", { status: 403 });
  const me = await reader();
  if (!me) return Response.json({ error: "Sign in required" }, { status: 401 });
  const parsed = z
    .object({ name: z.string().trim().min(1).max(120) })
    .safeParse(await req.json().catch(() => null));
  if (!parsed.success) return Response.json({ error: "Enter your name." }, { status: 400 });
  await getDb().update(readers).set({ name: parsed.data.name }).where(eq(readers.id, me.id));
  return Response.json({ ok: true, name: parsed.data.name }, { headers: noStore });
}

/**
 * Deletes the reader's account and study data (progress, answers, flashcards, notes, settings,
 * password, grand-test results). Payment records are kept, as accounts law requires.
 */
export async function DELETE(req: Request) {
  if (!sameOrigin(req)) return new Response("Forbidden", { status: 403 });
  const me = await reader();
  if (!me) return Response.json({ error: "Sign in required" }, { status: 401 });
  const parsed = z
    .object({ confirm: z.string().max(254) })
    .safeParse(await req.json().catch(() => null));
  const email = (me.viewer.email ?? "").toLowerCase();
  if (!parsed.success || parsed.data.confirm.trim().toLowerCase() !== email)
    return Response.json({ error: "Type your email exactly to confirm." }, { status: 400 });
  const db = getDb();
  const owner = "reader:" + me.id;
  await db.batch([
    db.delete(progress).where(eq(progress.owner, owner)),
    db.delete(attempts).where(eq(attempts.owner, owner)),
    db.delete(mistakes).where(eq(mistakes.owner, owner)),
    db.delete(cards).where(eq(cards.owner, owner)),
    db.delete(grandResults).where(eq(grandResults.readerId, me.id)),
    db.delete(readerSettings).where(eq(readerSettings.readerId, me.id)),
    db.delete(readerPasswords).where(eq(readerPasswords.email, email)),
    db.delete(readers).where(eq(readers.id, me.id)),
  ]);
  const secure = new URL(req.url).protocol === "https:";
  return Response.json(
    { ok: true },
    {
      headers: {
        ...noStore,
        "Set-Cookie": cookieHeader(readerCookie, "", { maxAge: 0, secure }),
      },
    },
  );
}
