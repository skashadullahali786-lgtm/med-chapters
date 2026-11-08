# Isolated Vercel migration branch

This branch contains the safe staged strategy in `MIGRATION.md` and an intentional build gate in `vercel.json`. The source baseline remains on `main`. No working D1/R2/auth adapter is claimed, and no deployment is authorized by this branch.

The current `npm run migration:check` must fail because the application still uses Worker runtime imports, the D1 driver, trusted internal identity headers and over-limit transfer handlers. The Vercel build command stops before native compilation when these blockers are present. Do not remove the gate merely to get a green deployment.

Next implementation order:

1. Resolve inherited lint findings and keep the existing regression suites passing.
2. Obtain approved isolated staging resources and verified private backups outside Git.
3. Implement verified native-server sessions/editor authorization and owner-ID continuity.
4. Implement a tested D1 repository boundary preserving atomic approval/version writes.
5. Implement private R2 S3 access and authorization-scoped large-file transfers.
6. Replace the candidate framework entry with native Next.js; prove SSR/API/asset parity.
7. Verify native build, staging data parity, original imports, renderer/document editor, MCQs and private figures.
8. Ask for explicit approval before deploying a protected Vercel preview. Production/DNS cutover requires separate approval.

Do not attach production credentials to this branch or create production auto-deployment. The Cloudflare Worker, routing, Access policy, D1 and R2 resources remain the current production system.
