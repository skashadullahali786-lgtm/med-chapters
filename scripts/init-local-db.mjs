import { mkdir, writeFile } from "node:fs/promises";
import { spawnSync } from "node:child_process";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { configureToolEnvironment } from "./tool-environment.mjs";
if (process.argv.length !== 2) throw new Error("Local-only command; no extra flags accepted.");
const root = fileURLToPath(new URL("../", import.meta.url));
configureToolEnvironment(root);
const config = path.join(root, ".sites-runtime", "local-db.json");
await mkdir(path.dirname(config), { recursive: true });
await writeFile(
  config,
  JSON.stringify(
    {
      name: "med-chapters-local",
      compatibility_date: "2026-05-15",
      d1_databases: [
        {
          binding: "DB",
          database_name: "site-creator-d1",
          database_id: "00000000-0000-4000-8000-000000000000",
          migrations_dir: "../drizzle",
        },
      ],
    },
    null,
    2,
  ),
);
const result = spawnSync(
  process.execPath,
  [
    path.join(root, "node_modules/wrangler/bin/wrangler.js"),
    "d1",
    "migrations",
    "apply",
    "DB",
    "--local",
    "--config",
    config,
    "--persist-to",
    path.join(root, ".wrangler/state"),
  ],
  { cwd: root, stdio: "inherit", env: { ...process.env, CI: "1" } },
);
if (result.error) throw result.error;
process.exit(result.status ?? 1);
