# Cloudflare → Vercel migration strategy

**Status: source handoff ready; application is not deployable to Vercel unchanged. No Vercel deployment, DNS/routing change, production write or Cloudflare removal is authorized by this document.**

`main` is the preserved Cloudflare source baseline. `migration/vercel` contains the isolated staged strategy and a fail-closed Vercel configuration/preflight. It is a migration starting point, not a finished runtime adapter. No generic SQL gateway or new public endpoint has been deployed.

## Why a direct import will not work

The source imports Next.js APIs but builds with Vinext/Vite to a Cloudflare Worker. D1 and R2 are runtime binding objects. Vercel's native Next.js build executes neither `worker/index.ts` nor the Vite mock-auth/plugin chain. Merely changing `build` to `next build` leaves unresolved runtime imports and removes the verified authentication boundary. A static export cannot preserve dynamic SSR, CMS, private media, practice or owner-scoped state.

A native Next.js build is a separate target. [Next.js deployment requirements](https://nextjs.org/docs/app/getting-started/deploying) and [Vercel's Next.js integration](https://vercel.com/docs/frameworks/full-stack/nextjs) describe the target, not compatibility of this current Worker bundle.

## Minimum safe approach: retain D1 and private R2

1. **Source baseline.** Clone this private GitHub repository. Verify installation, local migrations, tests, type checks, lint and the existing Cloudflare build. Keep production available throughout.
2. **Private backup and staging.** Make a verified D1 export and R2 object inventory/backup outside Git. Restore a private staging clone. Obtain only staging credentials for local development/preview. Do not copy production credentials into CI or previews.
3. **Native Next.js runtime.** On `migration/vercel`, replace the Vinext build/dev/start path for the candidate with standard Next.js commands, while retaining a documented Cloudflare baseline/rollback branch. Preserve route contracts and source assets. Remove Worker-only imports from every server path reachable by Next.js.
4. **D1 data boundary.** Introduce a server-only repository adapter. Options to evaluate: Cloudflare's [D1 query API](https://developers.cloudflare.com/api/resources/d1/subresources/database/methods/query/) or a narrowly authenticated, separately deployed gateway using explicit operations. Do not expose a generic SQL endpoint. First prove atomic revision/article commits, parameter binding, result shape, JSON SQL, concurrency/version conflicts, idempotent card generation and owner isolation on staging. The current synchronous `getDb()`/Drizzle D1 code cannot simply be replaced by an HTTP URL. No atomicity equivalence is assumed until tested.
5. **R2 adapter.** Retain the private bucket/object-ID model, replacing Worker `get/put/delete` with a server-only S3-compatible client. [R2 provides an S3-compatible endpoint](https://developers.cloudflare.com/r2/api/s3/api/); credentials are server secrets and never `NEXT_PUBLIC_*` values. Use staging objects for all tests. Preserve `media/<id>` keys, private source IDs, MIME/size metadata, download authorization and deletion compensation when metadata writes fail.
6. **Large files.** Current figure uploads allow 5 MB, private sources 20 MB, and ZIPs are unpacked client-side before image uploads. Vercel Functions have a documented **4.5 MB request/response payload limit**, so existing upload and source-download handlers cannot simply be copied. Use short-lived, authorization-scoped [presigned R2 transfers](https://developers.cloudflare.com/r2/api/s3/presigned-urls/) or another explicitly tested transfer path. Validate content type, signature, size/checksum, object ownership and reuse permission before finalizing D1 metadata. Limit CORS to approved origins and never make the bucket public. Private source access must still require the owner. The limit applies to downloads too. [Vercel limits](https://vercel.com/docs/functions/limitations).
7. **Authentication and roles.** Choose and implement verified OIDC/session authentication for the native server, or explicitly design an Access-protected Vercel origin. Block forged `oai-authenticated-user-*` headers, enforce editor authorization server-side and test expired/wrong-audience tokens. Configure real sign-in/out/callback routes, allowed origins, secure cookies and CSRF/same-origin rules. Preserve existing `cloudflare-access:<sub>` ownership via a reviewed mapping. Do not map identities solely because a client supplies the same email.
8. **SSR, assets and UI.** Verify home/topic metadata, approved-snapshot selection, no draft leakage through SSR/RSC/static caches, private image responses, browser document editing/Markdown conversion, citations, table/list rendering, image zoom, separate MCQs, revision groups and mobile layout. `public/` may contain only genuinely public assets; protected R2 figures must never be copied there as a shortcut.
9. **Preview gate.** Run all tests and the acceptance matrix below on staging. After explicit approval, create a protected Vercel preview from the migration branch using staging-only credentials. Do not connect production auto-deploy or change the existing Worker URL.
10. **Cutover gate.** After a private restore drill, identity parity and full preview acceptance, propose a concrete production plan for approval. Preserve the Cloudflare Worker and data; keep Vercel writes disabled until approved. For any temporary dual-runtime period, designate one CMS writer and test read/write consistency rather than allowing uncoordinated editors. DNS/custom-domain changes require a separate explicit approval. Roll back application routing without rolling the database back over legitimate newer edits.

The preference is to retain the existing D1/R2 data services if the adapter meets correctness, security, latency and cost requirements. A later database migration is a separate decision; no Supabase/Postgres migration is implied.

## Candidate Vercel project settings — only after adapters pass

- Git: private repository, branch `migration/vercel` for a protected preview.
- Framework: Next.js; Node version: a supported Node 24 release validated against the lockfile.
- Install: `npm run install:ci` (or exact `npm ci --include=dev --include=optional` after CI validation).
- Build: `npm run migration:check` followed by native `next build` after the branch actually implements it. Do not point Vercel at `dist/client` or the Cloudflare Worker module.
- Output: framework default, not a static export.
- Environment: preview/staging only; fill the implemented adapter/session variables described in `docs/environment.md`. Proposed names in `.env.example` are not implemented integrations.
- Disable production auto-deployment until explicit cutover approval. Do not run `vercel --prod` during this handoff.

The migration branch's `vercel.json` intentionally stops at the readiness gate today. A successful static scan would still not certify authentication, medical correctness, atomicity or backup completeness.

## Acceptance matrix

| Area | Required evidence before preview/cutover |
| --- | --- |
| Tooling | Fresh install, full types/lint/tests, native Next build and reproducible settings |
| Authentication | Anonymous denial; spoofed headers rejected; expired/wrong audience rejected; editor versus reader separation; secure callbacks |
| Data | Matching staging schema/counts/IDs; atomic revision writes; conflict rejection; approved snapshot unchanged by draft edits |
| Import | Markdown/JSON v1/ZIP with nested bullets, bold/citations/tables, original preservation and rollback; malformed data editable as draft but blocked at publication |
| Medical review | Unsupported claims, citations, doses/criteria/algorithms and MCQs require review; no auto-publication |
| Practice | Exactly four options/one answer; explanations and separate practice tile; misses, authored cards and progress ownership preserved |
| Media | All approved figures load; sources stay private; oversized upload/download path works; prohibited image/source reuse rejected |
| UI | Desktop/mobile editing, table scroll, zoom, spacing/font/focus/dark mode, collapse and contents links |
| Operations | Verified private D1/R2 restore, access/secret inventory, observability, rollback plan and explicit approval |

## Current unresolved work

A functional native Next.js data/storage/auth adapter has not been implemented or verified. A native build probe and `npm run migration:check` document the present blockers. Backup requirements are documented but production content backups and a restore drill are not claimed complete. See `docs/source-readiness-report.md` for actual command outcomes. Do not describe this repository as Vercel-ready merely because the Cloudflare build succeeds.
