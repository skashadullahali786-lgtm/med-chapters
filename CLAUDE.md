# Med Chapters — developer and agent instructions

## First actions

Read `README.md`, `MIGRATION.md`, `docs/architecture.md`, `docs/source-readiness-report.md`, `docs/environment.md` and `docs/backup-requirements.md`. Inspect actual code before assuming a framework, schema or feature. This is a Vinext/Workers application with Next-compatible imports, not a completed standard Next.js/Vercel port.

## Production boundary

- Preserve the deployed Cloudflare Worker, Access application, routes, D1 database and private R2 bucket.
- Do not deploy anywhere, change DNS, apply remote migrations, alter Access policies, rotate secrets or delete resources without an explicit user instruction for that action.
- No Vercel deployment is authorized by this handoff. Keep migration changes on `migration/vercel` or a descendant branch; do not merge into the Cloudflare baseline until reviewed.
- Run acceptance tests on a local emulator or an isolated staging clone. Never use production write credentials in Vercel previews, PR builds or tests.
- Source checkout contents are not a backup of D1/R2. Require a verified restore drill and explicit cutover approval before changing the system of record.

## Actual architecture

`app/workspace.tsx` owns library/saved/revision/admin navigation. `app/ui/editorial.tsx` owns import, editor, prompt builder and review controls. `block-editor.tsx` + `document-editor.tsx` edit canonical Markdown; `lib/document-editing.ts` safely converts supported browser edits back to Markdown. `article-reader.tsx` + `rich-content.tsx` render the notes and separate interactive practice. `lib/article-import.ts` and `lib/content.ts` validate content. `db/index.ts` depends on `cloudflare:workers` and `drizzle-orm/d1`. `worker/index.ts` authenticates all production traffic before assets/API/SSR.

D1 tables: articles, revisions, sources, media, progress, attempts, mistakes, cards, corrections. JSON in `articles.data` contains body, references, MCQs, recall and authored flashcards. Private evidence/retrieval/suggestions and original imports live in revision JSON. `lib/server-article.ts` selects approved snapshots using `reviewed_at`; do not simplify it to expose the latest draft.

## Security and medical content rules

- Never trust client-supplied `oai-authenticated-user-*` headers on Vercel. They are safe here only behind the existing verified Worker path; replace this trust boundary before a native port.
- Current production Access allowlist admits editors only. Authentication alone is not a future multi-role authorization model. Do not admit general readers to admin APIs.
- Preserve owner IDs (currently `cloudflare-access:<verified sub>`) or create an explicitly reviewed mapping. Do not orphan progress, cards or sources when changing identity providers.
- Use server-side schema validation, same-origin mutation checks, private storage and explicit review. Never auto-publish or automatically assert medical correctness.
- Do not invent clinical facts, citations, source pages or PYQ provenance. Do not remove qualifications, laterality, units or exceptions to make notes shorter.
- Keep private textbook photos, licensed documents, patient data, production exports, credentials and environment files out of Git, logs and AI prompts. Only original/permitted illustrations may be published.
- Maintain conditional version checks and atomic revision/article writes. A naive D1 HTTP proxy is not an acceptable substitute for tested atomic batch behavior.

## Development

Use Node 24 and npm with the checked-in lockfile. Run `npm run install:ci`, `npm run db:local`, then `npm run dev -- --port 5180`. Mock sign-in is for loopback development only. Keep Markdown/JSON v1 compatibility and original imports; do not introduce destructive content migrations. Preserve document/blocks/Markdown round-trips, lists, tables, citations, callouts and private-image IDs.

Keep changes minimal and reusable. No Supabase/Tiptap migration, provider API requirement, framework upgrade or database replacement is implied by this task. Retrieve current primary docs when implementing platform-specific behavior.

## Required checks

Run `npm run test:notes`, `npm run typecheck`, `npm run lint`, `npm run build`, plus the local workflow tests for changes to import/review/storage/auth. Record failures honestly; do not weaken checks or manufacture green results. Browser-test desktop/mobile reading and editing, authentication, unpublished-draft isolation, MCQs and private figures. No deployment should be a side effect of these checks.

## Migration milestones

Use the staged gates in `MIGRATION.md`: safe source baseline → isolated staging data/auth → standard Next.js adapter implementation → full local/staging verification → explicit preview deployment approval → explicit production/DNS cutover approval. `npm run migration:check` is only a static blocker detector, not a security or medical certification.
