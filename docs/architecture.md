# Architecture and source inventory

Inspection date: 2026-11-08. Current production release: `b5b05805-b55b-4f88-8493-8d14f28e3090` at https://med-chapters.med-chapters.workers.dev/.

## Where the project lives

Complete working source was found on the Mac at:

`/Users/sekhashadullaali/Documents/Codex/2026-11-04/files-pasted-by-the-user-pg/work/pg-pearls`

It has a local `.git` repository, branch `main`, original HEAD `ccae0dba89c7140b4f32ffefe01e7ce6d6b2ff31`, no configured remote, and many newer modified/untracked implementation files. The old commit is not the complete current application. The handoff includes the actual working-tree source, including the deployed document editor. It starts a fresh audited Git history rather than uploading unreviewed old history.

The inspected Mac source contains a Sites hosting manifest and starter integrations, but no evidence of a configured GitHub remote. The connected GitHub repository listing returned no repositories; the independently authenticated GitHub CLI account had other repositories, with no Med Chapters match. The handoff does not repurpose another application repository. No assertion is made about unconnected accounts or other cloud workspaces.

## Folder structure

| Path | Responsibility |
| --- | --- |
| `app/page.tsx`, `app/topic/[slug]/page.tsx` | Dynamic home and approved article SSR/metadata |
| `app/workspace.tsx` | Client library, saved, revision and CMS navigation |
| `app/ui/` | Reader, document/block editor, import, prompt, review, references, MCQs, revision and illustrations |
| `app/api/` | Library/original import, revisions, media, sources, study, progress and correction routes |
| `app/chatgpt-auth.ts` | Reads internal identity headers; redirects to starter auth paths |
| `lib/` | Canonical content schema, Markdown, ZIP imports, evidence, rendering/export, learning and connector helpers |
| `db/` | Drizzle SQLite schema and Worker-bound D1 connection |
| `drizzle/` | Two SQL migrations plus Drizzle metadata snapshots |
| `worker/` | Cloudflare entry point, verified Access JWT/allowlist |
| `public/` | Original brand logo and favicon only; article figures are not here |
| `components/`, `hooks/`, `vendor/` | Shared UI, starter components and vendored styles/licenses |
| `scripts/` | Portable install/dev/build, local tests, Cloudflare build preparation, starter integration and handoff checks |
| `.openai/hosting.json` | Original Sites project identifier and `DB`/`BUCKET` binding names; identifier is not a credential |
| `vite.config.ts`, `next.config.ts` | Actual Vinext/Vite setup and minimal Next-compatible config |
| `examples/` | Original D1 example code, retained separately from the application |
| `docs/`, root Markdown | Handoff, format, operations, migration and verification documentation |

`docs/source-inventory.json` enumerates original exported source files. Generated/dependency/private data directories are excluded. The original directory remains intact.

## Framework and build

`package-lock.json` establishes npm. The build runs `scripts/run-framework.mjs` → `vinext build` → Vite Cloudflare plugin, outputting a Worker module under `dist/server/` and assets under `dist/client/`. A portable profile is the default for a clean clone. The old managed-workspace profile is ignored checkout-local state, not a deployment requirement.

The direct production preparation script sets `MED_CHAPTERS_DIRECT=1` and generates `dist/server/wrangler.direct.json` after building. It specifies existing D1/R2 bindings, `workers_dev=true`, `preview_urls=false`, `ASSETS.run_worker_first=true` and no starter connector service. It is generated output, intentionally excluded from Git. No checked-in root `wrangler.jsonc` exists in the inspected project.

## Cloudflare dependencies

| Integration | Actual code/use | Vercel implication |
| --- | --- | --- |
| `cloudflare:workers` | `db/index.ts`, media/source routes | Runtime module must be removed/replaced on the native path |
| D1 | `drizzle-orm/d1`, `env.DB`, SQLite JSON SQL, prepared statements and atomic `db.batch` | Server data adapter/repository refactor required; keep D1 if practical |
| R2 | `env.BUCKET.get/put/delete`, streams, private object keys | S3-compatible server adapter and large-file upload/download design required |
| Worker entry / `ASSETS` | Authenticates before SSR, APIs and static assets | Vercel does not execute this Worker entry; equivalent protection is required |
| Cloudflare Access | RS256 JWT, issuer/audience/JWKS, editor allowlist | Replace/relocate verified identity boundary; do not trust inbound identity headers |
| Vinext/Vite | Worker/RSC/SSR/client bundle build | Replace deployment entry/build with tested native Next.js or a verified alternative |
| Starter Sites/connector integrations | Mock loopback auth and optional connector context | Not a Vercel identity provider or production migration adapter |
| KV / Durable Objects / Queues / Cron | No application bindings or jobs found | No service migration found for these products |
| Filesystem | Build/install scripts and local emulator only | Runtime persistent data must stay in D1/R2; do not use Vercel local disk for uploads |

D1's internal `_cf_KV` table is **not** an application Workers KV binding. See [Cloudflare's D1 explanation](https://developers.cloudflare.com/d1/best-practices/import-export-data/).

## Data placement and schema

- `articles`: current editable canonical JSON (`data`), status, version, slug, reviewer, `reviewed_at` and timestamps. Body Markdown, MCQs, reference metadata, recall and authored cards are inside JSON, not separate files.
- `revisions`: full version snapshots, original import on the first imported revision, and private evidence/retrieval/suggestions. Audit actor and timestamps are included.
- `media`: figure IDs, owner and MIME/name/size metadata. R2 stores permitted published illustrations at `media/<id>`.
- `sources`: private source metadata; R2 object keys are the source IDs. Owner checks protect private source downloads. PDFs/photos never belong in Git.
- `progress`, `attempts`, `mistakes`, `cards`: owner-scoped learning state, immutable question snapshots and scheduling.
- `corrections`: submitted correction reports and resolution metadata.

The two checked-in migrations create nine application tables and add `articles.reviewed_at`. D1 also has migration/internal tables. The reader selects the last approved revision while a newer draft is edited; preserving that behavior is essential.

Read-only production metadata inspection found **2 published articles, 1 soft-deleted article, 6 media records, and 0 source metadata records**. These counts do not establish that the R2 bucket has no orphan/private objects. No production records were exported into this repository or modified. R2 backup completeness still requires a private object inventory and restore verification.

## Authentication and authorization

Cloudflare Access protects all traffic. `worker/access.ts` verifies issuer, audience, RS256, expiry/issued-at/subject and an explicit email allowlist. The Worker overwrites internal user ID/email headers, strips the external assertion, and passes the request to Vinext. User IDs are `cloudflare-access:<sub>`.

`app/chatgpt-auth.ts` trusts those internal headers. It is not independently safe on an openly accessible Vercel deployment. Production currently treats admitted users as editors; there is no general-reader versus editor multi-role rollout. APIs require this trusted sign-in; mutation routes check Origin, and study/source data is owner-scoped. The migration must preserve authorization and identity continuity, not just replace the login screen.

Local mock auth is a separate loopback-only Vite plugin; the original Sites callback/sign-in paths do not magically become native Next.js routes on Vercel. No background AI processing or paid AI API is required by the implemented import/manual-edit workflow.
