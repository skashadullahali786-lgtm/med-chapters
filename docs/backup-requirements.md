# Database and storage backup requirements

This is a source-only handoff. No production article database, source PDFs, licensed photographs, private learning records or R2 objects have been uploaded to GitHub. Production is still served by Cloudflare. A read-only count/schema check is not a backup or restore drill.

Before implementing a migration against production data:

1. Store a timestamped D1 SQL export in encrypted storage outside the repository. Include all nine application tables and all article revisions, approved pointers/statuses, version fields, owner IDs, MCQ snapshots and audit metadata. Use Cloudflare's [export procedure](https://developers.cloudflare.com/d1/best-practices/import-export-data/). Record a [Time Travel](https://developers.cloudflare.com/d1/reference/time-travel/) bookmark/retention status where available; do not assume it backs up R2 or that its retention is unlimited.
2. Inventory every object in private R2: object key, size, checksum/ETag semantics, MIME metadata and any version/lifecycle information. Back up both `media/<id>` figures and source-ID objects. Do not assume zero `sources` rows means the bucket has no private or orphaned source objects. Obtain narrowly scoped read credentials only through the owner's secure setup.
3. Cross-check D1 `media`/`sources` IDs against object keys. Identify missing objects and orphaned objects without deleting either. Preserve captions and original permissions/provenance information in article/revision JSON.
4. Preserve Worker source/release ID, binding names/resource identifiers, Access policy/issuer/audience, environment variable names and owner identity strategy. Store actual credentials separately in a secrets vault, not in backup notes or SQL committed to Git.
5. Restore D1 and R2 to **isolated staging resources**. Verify table counts, per-record IDs/version/status, original imports, approval pointers, MCQs, learning ownership and actual image/source bytes. Exercise anonymous/unauthorized denial and private-source owner checks. Never restore a test export over production.
6. Keep a private manifest with backup time, checksums, encryption/access policy, test results and retention plan. Repeat a consistency check immediately before any approved cutover if production has changed.

At inspection, D1 had two published articles, one soft-deleted article, six media metadata rows and zero source metadata rows. The handoff did not perform a complete R2 inventory, content export or private restore drill. Those remain explicit cutover blockers. The current Worker, routes, Access policy, D1 data and R2 bucket must remain intact until the replacement is verified and approved.
