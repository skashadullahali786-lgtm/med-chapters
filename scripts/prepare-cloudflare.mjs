import { readFile, writeFile } from "node:fs/promises";
import { spawnSync } from "node:child_process";

const [databaseId, databaseName, bucketName] = process.argv.slice(2);
if (
  !/^[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i.test(databaseId ?? "") ||
  databaseId === "00000000-0000-4000-8000-000000000000" ||
  !/^[a-z0-9][a-z0-9_-]+$/i.test(databaseName ?? "") ||
  !/^[a-z0-9][a-z0-9-]+$/.test(bucketName ?? "")
) {
  console.error(
    "Usage: node scripts/prepare-cloudflare.mjs <D1 database ID> <D1 name> <private R2 bucket name>",
  );
  process.exit(1);
}

const build = spawnSync(process.execPath, ["scripts/run-framework.mjs", "build"], {
  env: { ...process.env, MED_CHAPTERS_DIRECT: "1" },
  stdio: "inherit",
});
if (build.error) throw build.error;
if (build.status !== 0) process.exit(build.status ?? 1);

const config = JSON.parse(await readFile("dist/server/wrangler.json", "utf8"));
delete config.topLevelName;
config.name = "med-chapters";
config.workers_dev = true;
config.preview_urls = false;
config.d1_databases = [
  {
    binding: "DB",
    database_id: databaseId,
    database_name: databaseName,
    migrations_dir: "../../drizzle",
  },
];
config.r2_buckets = [{ binding: "BUCKET", bucket_name: bucketName }];
config.assets = { ...config.assets, binding: "ASSETS", run_worker_first: true };
// Reminder emails once a day at 08:00 India time (02:30 UTC).
config.triggers = { crons: ["30 2 * * *"] };
await writeFile("dist/server/wrangler.direct.json", JSON.stringify(config, null, 2) + "\n");
console.log("Prepared dist/server/wrangler.direct.json for private Cloudflare deployment.");
