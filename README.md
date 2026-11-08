# Med Chapters

Private medical education CMS and notebook-style article reader. This repository is a source handoff from the existing Cloudflare deployment to GitHub/Claude Code. **It is not yet a Vercel-ready Next.js application.** Production remains at https://med-chapters.med-chapters.workers.dev/.

## Architecture

- React 19.2.6 / TypeScript / Tailwind 4, App Router-shaped source.
- **Vinext 1.0.0-beta.5 + Vite 8.0.13** compile the application to a Cloudflare Worker. The installed `next` 16.3.4 supplies compatible imports; `npm run build` does not execute `next build`.
- Cloudflare D1 (SQLite) through Drizzle, private Cloudflare R2 objects, Cloudflare Access JWT verification and an editor email allowlist.
- Custom Markdown-backed document/block editor. This implementation does **not** use Supabase or Tiptap.
- No mandatory paid AI API. ChatGPT, Claude or Gemini produce external Markdown/JSON, which is imported as an unpublished draft.

Read [CLAUDE.md](CLAUDE.md), [architecture](docs/architecture.md), [migration requirements](MIGRATION.md) and [verification report](docs/source-readiness-report.md) before changing hosting or authentication.

## Clean setup

Use Node 24 (the handoff is pinned by `.nvmrc`) and npm. Preserve `package-lock.json`.

```sh
nvm install
nvm use
npm run install:ci
npm run db:local
npm run dev -- --port 5180
```

`db:local` applies the checked-in migrations **only to the local emulator**. It does not use production data. Visit `http://127.0.0.1:5180/signin-with-chatgpt?return_to=/?view=admin` for the existing loopback-only mock sign-in. Local articles and media start empty except for the original sample. Never expose mock sign-in on a public host.

Local environment files are optional for mock development. Copy `.env.example` only when configuring the relevant server-side environment; it contains placeholders, not working credentials. D1/R2 bindings are runtime objects, not database URL strings.

## Commands

| Command | Purpose |
| --- | --- |
| `npm run install:ci` | Exact npm lockfile installation, including optional platform dependencies |
| `npm run db:local` | Local-only D1 migrations; rejects extra command arguments |
| `npm run dev -- --port 5180` | Vinext local editor/reader |
| `npm run typecheck` | Full TypeScript check |
| `npm run lint` | Existing ESLint/React/Next rule checks; see reported legacy findings |
| `npm run test:notes` | Schema, Markdown, renderer, document-editor and offline regressions |
| `MED_TEST_ORIGIN=http://127.0.0.1:5180 npm run test:notes:workflow` | Local draft/review publication safeguards; disposable fixture is moved to Trash |
| `npm run build` | Current Vinext/Cloudflare build; not a Vercel build |
| `npm start` | Runs the built Worker locally; does not deploy or simulate login |
| `npm run migration:check` | Reports the native-Vercel blockers; expected to fail before the port |
| `npm run format` / `npm run format:check` | Prettier formatting (CI fails on unformatted code) |
| `npm run backup` | **Read-only** production D1 export + R2 figure/source download to `~/MedChapters-Backups`, followed by a restore drill |
| `npm run backup -- --local` | Same, against the local emulator (safe for testing) |
| `npm run backup -- --verify <folder>` | Restore drill only: reload a backup into a throwaway local D1 and check counts and checksums |
| `npm run backup:schedule` | macOS: install the weekly backup (Sundays 21:07); `-- --uninstall` removes it |

Original additional acceptance scripts remain in `scripts/`; consult the verification report for exactly which were run. Never point destructive test fixtures at production.

## Implemented features

- Compact subject/topic library with search, nested collapse and subject-wise revision.
- Numbered/collapsible notes, sticky contents, citations, nested bullets, responsive tables, detail views, font/spacing controls, dark/focus modes and private image zoom.
- Direct document editing, structural blocks and Markdown views; photo permission checks and table editing.
- Markdown/JSON/ZIP import, original import preservation, revision history, rollback to an editable draft and soft-delete/restore.
- References, claim evidence, retrieval gaps, review suggestions and medical approval controls. Draft edits preserve the last approved reader snapshot.
- Single-tile interactive MCQs, missed questions, flashcards, spaced revision, progress, bookmarks and correction reports.

Source code is not a content backup; use `npm run backup` (see [backup requirements](docs/backup-requirements.md)). Articles/MCQs/reference metadata are D1 records; article figures and private sources are R2 objects. See [backup requirements](docs/backup-requirements.md). The Git repository deliberately excludes these private records and uploads.

## Existing Cloudflare deployment

The live Worker is `med-chapters`; its `DB` and `BUCKET` bindings refer to the existing `med-chapters` D1 database and private `med-chapters-private` R2 bucket. `ASSETS` serves built files only after the Worker authenticates requests. The generated `dist/server/wrangler.direct.json` is created by `scripts/prepare-cloudflare.mjs`; there is no checked-in root Wrangler deployment config.

Do not run deployment, migration, secret, DNS or resource-creation commands against production without explicit approval. Do not recreate the existing database or bucket. [CLOUDFLARE.md](CLOUDFLARE.md) describes the inherited Cloudflare setup; its initial-resource creation steps are historical, not instructions to replace production.

## Claude Code / Vercel

Clone the private repository, open this folder in Claude Code, and follow `CLAUDE.md`. Use the separate `migration/vercel` branch for the staged migration strategy. Do not connect Vercel auto-deploy, deploy a preview, change DNS or cut over production until explicitly approved. Native Next.js authentication, data/storage adapters and large-file transfer still need implementation and testing; see `MIGRATION.md`.
