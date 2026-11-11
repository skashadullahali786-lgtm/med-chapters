import { env } from "cloudflare:workers";

/** Every table in the database, exported one file each. */
export const backupTables = [
  "articles",
  "revisions",
  "sources",
  "media",
  "progress",
  "attempts",
  "mistakes",
  "cards",
  "corrections",
  "readers",
  "reader_passwords",
  "payments",
  "reader_settings",
  "coupons",
  "grand_results",
  "chapter_reads",
] as const;
/** Weekly copies kept; older ones are removed automatically. */
export const keepBackups = 12;
const prefix = "backups/";

/**
 * Copies every database table to private storage as JSON under backups/<date>/, with a
 * manifest of row counts. Images are already stored there (media/), so they are not copied.
 */
export async function runBackup(now = new Date()) {
  if (!env.DB || !env.BUCKET) throw new Error("Database or storage is not connected.");
  const date = new Date(now.getTime() + 5.5 * 3_600_000).toISOString().slice(0, 10);
  const counts: Record<string, number> = {};
  for (const table of backupTables) {
    const { results } = await env.DB.prepare(`SELECT * FROM ${table}`).all();
    counts[table] = results.length;
    await env.BUCKET.put(`${prefix}${date}/${table}.json`, JSON.stringify(results), {
      httpMetadata: { contentType: "application/json" },
    });
  }
  await env.BUCKET.put(
    `${prefix}${date}/manifest.json`,
    JSON.stringify({ createdAt: now.toISOString(), tables: counts }, null, 2),
    { httpMetadata: { contentType: "application/json" } },
  );
  const removed = await pruneBackups();
  return { date, tables: Object.keys(counts).length, rows: counts, removed };
}

/** Backup dates in storage, newest first, with their total size. */
export async function listBackups() {
  if (!env.BUCKET) return [];
  const sizes = new Map<string, number>();
  let cursor: string | undefined;
  do {
    const page = await env.BUCKET.list({ prefix, cursor });
    for (const object of page.objects) {
      const date = object.key.slice(prefix.length).split("/")[0];
      sizes.set(date, (sizes.get(date) ?? 0) + object.size);
    }
    cursor = page.truncated ? page.cursor : undefined;
  } while (cursor);
  return [...sizes]
    .map(([date, bytes]) => ({ date, bytes }))
    .sort((a, b) => b.date.localeCompare(a.date));
}

async function pruneBackups() {
  const old = (await listBackups()).slice(keepBackups);
  for (const backup of old) {
    const keys = [
      `${prefix}${backup.date}/manifest.json`,
      ...backupTables.map((t) => `${prefix}${backup.date}/${t}.json`),
    ];
    await env.BUCKET!.delete(keys);
  }
  return old.map((backup) => backup.date);
}

export async function backupFile(date: string, file: string) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) return null;
  if (file !== "manifest" && !(backupTables as readonly string[]).includes(file)) return null;
  return env.BUCKET?.get(`${prefix}${date}/${file}.json`) ?? null;
}
