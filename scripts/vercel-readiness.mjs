// Read-only static blocker detector. No deployment, provisioning, credentials or network calls.
import { readFile, readdir } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";
const root = fileURLToPath(new URL("../", import.meta.url));
const blockers = [];
const pkg = JSON.parse(await readFile(path.join(root, "package.json"), "utf8"));
if (!/\bnext build\b/.test(pkg.scripts?.build ?? ""))
  blockers.push("Build still targets Vinext/Workers rather than native next build.");
async function walk(dir) {
  for (const entry of await readdir(dir, { withFileTypes: true })) {
    const name = path.join(dir, entry.name);
    if (entry.isDirectory()) await walk(name);
    else if (/\.(?:ts|tsx|mjs|mts)$/.test(name)) {
      const source = await readFile(name, "utf8");
      const relative = path.relative(root, name);
      if (/(?:from\s*|import\s*\()['"]cloudflare:workers['"]/.test(source))
        blockers.push(relative + ": Cloudflare Worker runtime import.");
      if (/from\s*['"]drizzle-orm\/d1['"]/.test(source))
        blockers.push(relative + ": D1 binding driver has no native-Vercel adapter.");
      if (relative === "app/chatgpt-auth.ts" && source.includes("oai-authenticated-user-id"))
        blockers.push(
          relative +
            ": trusted internal headers require a verified native-server authentication boundary.",
        );
      if (
        relative.startsWith("app/api/") &&
        source.includes("req.formData()") &&
        /5\s*\*\s*1024\s*\*\s*1024|20\s*\*\s*1024\s*\*\s*1024/.test(source)
      )
        blockers.push(
          relative +
            ": file transfer can exceed Vercel Function payload limits; implement a private direct-transfer path.",
        );
    }
  }
}
for (const dir of ["app", "lib", "db"]) await walk(path.join(root, dir));
console.log(
  "Native Vercel readiness: " + (blockers.length ? "NOT READY" : "no known static blockers"),
);
for (const blocker of blockers) console.log("- " + blocker);
console.log(
  "This scan does not certify security, medical accuracy, runtime parity or backup completeness. See MIGRATION.md.",
);
process.exitCode = blockers.length ? 1 : 0;
