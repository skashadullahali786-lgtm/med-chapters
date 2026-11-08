#!/usr/bin/env node
/*
 * Med Chapters content backup (read-only).
 *
 *   node scripts/backup.mjs                 production D1 + R2 -> ~/MedChapters-Backups/<UTC time>
 *   node scripts/backup.mjs --out <dir>     choose the parent folder (must be outside this repository)
 *   node scripts/backup.mjs --local         back up the local emulator instead (for testing)
 *   node scripts/backup.mjs --verify <dir>  restore drill: load a backup into a throwaway local
 *                                           D1 and check row counts and file checksums
 *
 * Production mode only READS: `wrangler d1 export`, read-only SELECTs, `wrangler d1 time-travel
 * info` and `wrangler r2 object get`. It needs Wrangler signed in to the Cloudflare account
 * (`npx wrangler login`, or CLOUDFLARE_API_TOKEN with D1 read/export and R2 read access).
 * Note: Cloudflare says a running D1 export blocks other requests to that database while it
 * runs; for this database size that is a moment, but schedule it at a quiet time.
 *
 * Backups contain private notes, learning records and figures. They are written outside the
 * repository and must never be committed, uploaded to AI tools or shared.
 */
import { spawnSync } from "node:child_process";
import { createHash } from "node:crypto";
import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { homedir, tmpdir } from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";

const root = fileURLToPath(new URL("../", import.meta.url));
const wranglerBin = path.join(root, "node_modules", "wrangler", "bin", "wrangler.js");
const tables = [
  "articles",
  "revisions",
  "sources",
  "media",
  "progress",
  "attempts",
  "mistakes",
  "cards",
  "corrections",
];

const args = process.argv.slice(2);
const flag = (name) => args.includes(name);
const option = (name) => {
  const index = args.indexOf(name);
  if (index === -1) return undefined;
  const value = args[index + 1];
  if (!value || value.startsWith("--")) fail(`${name} needs a value.`);
  return value;
};
const known = new Set(["--local", "--out", "--verify"]);
for (const [index, arg] of args.entries()) {
  if (arg.startsWith("--") && !known.has(arg)) fail(`Unknown option ${arg}.`);
  if (!arg.startsWith("--") && !["--out", "--verify"].includes(args[index - 1]))
    fail(`Unexpected argument ${arg}.`);
}

let unfinishedDir = null;
function fail(message) {
  console.error("Backup failed: " + message);
  // Never leave a half-written backup that could be mistaken for a complete one.
  if (unfinishedDir && !existsSync(path.join(unfinishedDir, "manifest.json")))
    rmSync(unfinishedDir, { recursive: true, force: true });
  process.exit(1);
}

function wranglerError(result) {
  const output = `${result.stdout ?? ""}\n${result.stderr ?? ""}`;
  const json = output.match(/"text":\s*"((?:[^"\\]|\\.)*)"/);
  if (json) return JSON.parse(`"${json[1]}"`);
  return output
    .split("\n")
    .filter((line) => line.trim() && !/Proxy environment variables/.test(line))
    .slice(-8)
    .join("\n");
}

function wrangler(commandArgs, { json = false } = {}) {
  if (!existsSync(wranglerBin)) fail("Wrangler is not installed. Run npm run install:ci first.");
  const result = spawnSync(process.execPath, [wranglerBin, ...commandArgs], {
    cwd: root,
    encoding: "utf8",
    maxBuffer: 256 * 1024 * 1024,
    env: { ...process.env, WRANGLER_SEND_METRICS: "false" },
  });
  if (result.error) throw result.error;
  if (result.status !== 0) {
    fail(
      `wrangler ${commandArgs.slice(0, 3).join(" ")} exited with ${result.status}.\n${wranglerError(result)}`,
    );
  }
  if (!json) return result.stdout;
  const start = result.stdout.indexOf("[");
  if (start === -1) fail(`wrangler ${commandArgs.slice(0, 3).join(" ")} returned no JSON.`);
  return JSON.parse(result.stdout.slice(start));
}

const sha256 = (file) => createHash("sha256").update(readFileSync(file)).digest("hex");
const insideRepo = (dir) => {
  const relative = path.relative(root, path.resolve(dir));
  return !relative.startsWith("..") && !path.isAbsolute(relative);
};

function target(local) {
  if (local)
    return {
      mode: "local",
      database: "site-creator-d1",
      bucket: "site-creator-r2",
      flags: ["--local", "--persist-to", path.join(root, ".wrangler", "state")],
      d1Flags: [
        "--local",
        "--config",
        path.join(root, ".sites-runtime", "local-db.json"),
        "--persist-to",
        path.join(root, ".wrangler", "state"),
      ],
    };
  return {
    mode: "production",
    database: process.env.MED_BACKUP_DB || "med-chapters",
    bucket: process.env.MED_BACKUP_BUCKET || "med-chapters-private",
    flags: ["--remote"],
    d1Flags: ["--remote"],
  };
}

function query(t, sql) {
  if (!/^\s*SELECT\b/i.test(sql)) fail("Only SELECT statements are allowed in backups.");
  const output = wrangler(["d1", "execute", t.database, ...t.d1Flags, "--json", "--command", sql], {
    json: true,
  });
  return output[0]?.results ?? [];
}

function backup() {
  const t = target(flag("--local"));
  if (t.mode === "local" && !existsSync(path.join(root, ".sites-runtime", "local-db.json")))
    fail("No local database. Run npm run db:local first.");
  const parent = path.resolve(option("--out") ?? path.join(homedir(), "MedChapters-Backups"));
  if (insideRepo(parent))
    fail("Write backups outside the repository so they can never be committed.");
  const stamp = new Date().toISOString().replace(/[:.]/g, "-");
  const dir = path.join(parent, `${stamp}${t.mode === "local" ? "-local" : ""}`);
  mkdirSync(path.join(dir, "objects"), { recursive: true, mode: 0o700 });
  unfinishedDir = dir;
  console.log(`Backing up ${t.mode} ${t.database} / ${t.bucket} to ${dir}`);

  // 1. Row counts and object keys first (read-only), then the full SQL export.
  const counts = {};
  for (const table of tables)
    counts[table] = Number(query(t, `SELECT COUNT(*) AS n FROM ${table}`)[0]?.n ?? 0);
  const media = query(t, "SELECT id, mime, size FROM media ORDER BY id");
  const sources = query(t, "SELECT id, mime, size FROM sources ORDER BY id");
  let timeTravel = null;
  if (t.mode === "production") {
    const info = spawnSync(
      process.execPath,
      [wranglerBin, "d1", "time-travel", "info", t.database, "--json"],
      { cwd: root, encoding: "utf8" },
    );
    timeTravel = info.status === 0 ? info.stdout.trim() : "unavailable";
  }
  const sqlFile = path.join(dir, "d1.sql");
  if (t.mode === "local") {
    // `d1 export` has no --persist-to; a config in the repo root makes Wrangler's default
    // local state (<config dir>/.wrangler/state) the same database the dev server uses.
    const config = path.join(root, ".backup-local.wrangler.json");
    writeFileSync(config, readFileSync(path.join(root, ".sites-runtime", "local-db.json")));
    try {
      wrangler(["d1", "export", t.database, "--local", "--config", config, "--output", sqlFile]);
    } finally {
      rmSync(config, { force: true });
    }
  } else {
    wrangler(["d1", "export", t.database, "--remote", "--output", sqlFile]);
  }
  if (!existsSync(sqlFile)) fail("The D1 export produced no file.");

  // 2. Every R2 object the database knows about.
  const objects = [];
  const missing = [];
  const wanted = [
    ...media.map((row) => ({ key: "media/" + row.id, kind: "media", ...row })),
    ...sources.map((row) => ({ key: row.id, kind: "source", ...row })),
  ];
  for (const item of wanted) {
    if (!/^[A-Za-z0-9/_-]+$/.test(item.key)) {
      missing.push({ key: item.key, reason: "unexpected key format; not fetched" });
      continue;
    }
    const file = path.join(dir, "objects", item.key.replaceAll("/", "__"));
    const result = spawnSync(
      process.execPath,
      [wranglerBin, "r2", "object", "get", `${t.bucket}/${item.key}`, ...t.flags, "--file", file],
      { cwd: root, encoding: "utf8" },
    );
    if (result.status !== 0 || !existsSync(file)) {
      const why = `${result.stderr || ""}\n${result.stdout || ""}`
        .split("\n")
        .map((line) => line.trim())
        .filter((line) => line && !/proxy|wrangler \d|^[─-]+$/i.test(line))
        .slice(-2)
        .join(" ");
      missing.push({ key: item.key, reason: why || "not found in bucket or download failed" });
      continue;
    }
    const bytes = readFileSync(file).length;
    objects.push({
      key: item.key,
      kind: item.kind,
      file: path.relative(dir, file),
      mime: item.mime,
      bytes,
      recordedSize: Number(item.size),
      sha256: sha256(file),
    });
  }

  const manifest = {
    format: "med-chapters-backup/1",
    createdAt: new Date().toISOString(),
    mode: t.mode,
    database: t.database,
    bucket: t.bucket,
    sourceCommit:
      spawnSync("git", ["rev-parse", "HEAD"], { cwd: root, encoding: "utf8" }).stdout?.trim() ||
      null,
    d1: { file: "d1.sql", sha256: sha256(sqlFile), bytes: readFileSync(sqlFile).length, counts },
    timeTravel,
    objects,
    missing,
    limitations: [
      "R2 objects are fetched by the keys recorded in D1 (media/<id> and source IDs). Objects in the bucket with no D1 row are not listed by Wrangler and are not included.",
    ],
  };
  writeFileSync(path.join(dir, "manifest.json"), JSON.stringify(manifest, null, 2) + "\n", {
    mode: 0o600,
  });
  console.log(
    `Done: ${Object.entries(counts)
      .map(([k, v]) => `${k} ${v}`)
      .join(
        ", ",
      )}; ${objects.length} files saved${missing.length ? `, ${missing.length} MISSING` : ""}.`,
  );
  if (missing.length) {
    for (const item of missing) console.error(`  missing ${item.key}: ${item.reason}`);
    process.exitCode = 2;
  }
  return dir;
}

function verify(dir) {
  const manifestFile = path.join(dir, "manifest.json");
  if (!existsSync(manifestFile)) fail(`No manifest.json in ${dir}.`);
  const manifest = JSON.parse(readFileSync(manifestFile, "utf8"));
  const problems = [];
  const sqlFile = path.join(dir, manifest.d1.file);
  if (sha256(sqlFile) !== manifest.d1.sha256) problems.push("d1.sql checksum does not match");
  for (const object of manifest.objects) {
    const file = path.join(dir, object.file);
    if (!existsSync(file)) problems.push(`missing file ${object.file}`);
    else if (sha256(file) !== object.sha256) problems.push(`checksum mismatch ${object.file}`);
  }

  // Restore the SQL into a brand-new, throwaway local D1 (never a real database).
  const scratch = mkdtempSync(path.join(tmpdir(), "med-chapters-restore-"));
  try {
    const config = path.join(scratch, "wrangler.json");
    writeFileSync(
      config,
      JSON.stringify({
        name: "med-chapters-restore-drill",
        compatibility_date: "2026-05-15",
        d1_databases: [
          {
            binding: "DB",
            database_name: "restore-drill",
            database_id: "00000000-0000-4000-8000-000000000001",
          },
        ],
      }),
    );
    const flags = ["--local", "--config", config, "--persist-to", path.join(scratch, "state")];
    wrangler(["d1", "execute", "restore-drill", ...flags, "--file", sqlFile, "--yes"]);
    for (const table of tables) {
      const output = wrangler(
        [
          "d1",
          "execute",
          "restore-drill",
          ...flags,
          "--json",
          "--command",
          `SELECT COUNT(*) AS n FROM ${table}`,
        ],
        { json: true },
      );
      const restored = Number(output[0]?.results?.[0]?.n ?? -1);
      if (restored !== manifest.d1.counts[table])
        problems.push(`${table}: restored ${restored} rows, expected ${manifest.d1.counts[table]}`);
    }
  } finally {
    rmSync(scratch, { recursive: true, force: true });
  }

  if (manifest.missing?.length)
    problems.push(`${manifest.missing.length} object(s) were missing when the backup was taken`);
  if (problems.length) {
    console.error(`Restore drill FAILED for ${dir}:`);
    for (const problem of problems) console.error("  - " + problem);
    process.exit(1);
  }
  console.log(
    `Restore drill passed for ${path.basename(dir)}: all ${tables.length} tables restored with matching row counts; ${manifest.objects.length} files match their checksums.`,
  );
}

if (flag("--verify")) {
  verify(path.resolve(option("--verify")));
} else {
  const dir = backup();
  if (process.exitCode !== 2) verify(dir);
}
