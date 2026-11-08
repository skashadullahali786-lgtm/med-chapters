# Med Chapters — product architecture and operations

## Product decisions

The strongest product is a trusted reading-to-practice loop, not a large automatically generated content catalogue. Start with a small medically reviewed pilot. Keep clinical accuracy, source traceability and question quality ahead of coverage. All 19 subjects are navigable; a subject without content honestly displays an empty state.

Separate reference verification from medical approval. A valid URL is not proof that a source supports a claim. Maintain numbered claim citations in article text and manually check each reference before approval. Imported work is always a draft. Original PYQ-style questions are the default; never describe a question as an actual PYQ without documented provenance and permission.

Use private source storage, editorial version history and explicit human review. Avoid paid AI dependencies: export a prompt, attach sources in a chosen external tool, then import original Markdown or JSON. Source uploads are not copied into articles.

## Implemented first phase

- Responsive 19-subject library with subject filters and full-text matching of loaded titles, body, systems and topics.
- Subject → system → topic → subtopic metadata, per-topic server routes and page metadata.
- Original external-ear sample, original SVG schematic, numbered references and three original practice questions. It is explicitly unreviewed sample content.
- Reading outline, rapid recall, cited references, related-topic discovery, single-answer MCQs with all distractor explanations, clue/trap/takeaway, score and retry incorrect.
- Durable per-user bookmarks, revised state and most recent score.
- Editorial article forms, Markdown body editor, structured JSON editor for references and MCQs, preview, draft/review/publish workflow and saved revision restoration.
- Configurable prompt builder for ChatGPT/Claude/Gemini, clipboard export, Markdown/JSON imports.
- Multiple JPG/PNG/PDF uploads grouped by subject/topic; private authenticated downloads.

## Current implementation boundaries

This is an owner-private pilot hosted on Sites, using Vinext's Next-compatible React and TypeScript model, Cloudflare Workers, D1/Drizzle and private R2. It is not a deployed Supabase/PostgreSQL application. The editor uses visual content blocks with a Markdown source view. Structured JSON remains available for import. Library search ranks title and body matches and expands curated synonyms. It is client-side and does not require PostgreSQL search. The reader supports headings, paragraphs, lists, tables, licensed uploaded illustrations, linear flowcharts, inline emphasis, and numbered citations. The sample illustration is application-owned SVG.

Hosted sign-in is provided by Sites. The entire pilot is owner-private; server operations additionally require identity, and user data and source downloads are scoped to the authenticated owner. The pilot does not yet implement multi-user author/reviewer/admin role assignment or separation of duties. Do not broaden Site access before implementing those permissions. The owner can act as author and reviewer in this pilot; recorded review confirms an action, not a medical credential.

References support URL, title, PMID, DOI, ISBN, edition, chapter and pages in the structured schema. No automated bibliographic verification or copyrighted PYQ import exists. No OCR, paid AI API, subscriptions, mock tests or TriagePG connection is implemented. Exam targeting is available in the prompt builder; the library does not display an exam filter because exam-specific tagging is not implemented.

## Page and component structure

`/`: library, saved topics, revision record and editorial workspace. `/topic/[slug]`: independently addressable published topic or unreviewed sample. Workspace navigation is client-side. A single top navigation serves Library, Saved, Revision and Manage. app/workspace.tsx coordinates library and progress; app/ui/article-reader.tsx owns reading and practice; app/ui/editorial.tsx owns authoring, prompts, imports and private sources; app/ui/ear-diagram.tsx contains the original illustration. lib/client.ts centralizes typed API requests and shared client data types. The editor stays mounted when changing workspace screens, preserving unsaved drafts. Topic links use real URLs. No new packages or database changes were needed for the simplification.

Metadata is generated per topic. The pilot sends noindex because its content and access are private. A public production catalogue should add canonical URLs, sitemap, structured Article/BreadcrumbList metadata and a review date policy after publication approvals.

## Data architecture

D1 tables, defined in db/schema.ts and versioned Drizzle migrations:

| Table | Role |
|---|---|
| articles | Unique ID/slug, title, subject, draft/review/published state, validated content JSON, version, reviewer, timestamp |
| revisions | Append-only content/status snapshots, actor and timestamp; restore creates another draft revision |
| sources | Owner ID, original filename, subject/topic, MIME, size, timestamp; bytes in R2 under an opaque ID |
| progress | Owner + topic key, bookmark, revised flag and latest score |

Schema validation enforces exactly four options, one integer correct answer in range 0–3 and four nonempty explanations. Imports strip unknown object fields. User-facing rendering uses React text, never raw imported HTML. Citation URLs must use HTTPS. Publishing requires an already-saved review state, explicit reviewer attestation, at least one reference and at least three MCQs. Editing a published article through Save draft removes it from the published library until approved again. Optimistic version checks reject conflicting edits.

For a Supabase production migration, normalize subjects/systems/topics/subtopics, article_sections, references, article_references, questions/options, attempts/answers, memberships, revision snapshots and assets. Use tsvector + GIN full-text search and trigram matching. Add row-level security: public selects only published revisions; authors edit assigned drafts; reviewers approve content; admins manage taxonomies and roles; source assets remain owner-only in a private bucket with short-lived signed downloads. Never expose service-role credentials to the client. Apply authorization to every mutation and private read. Use separate author and reviewer roles if editorial independence is required.

## Editorial workflow

1. Sign in to the private Site.
2. Add sources with subject/topic metadata. Uploaded material is private and downloaded as an attachment.
3. Configure a prompt, copy it, attach sources directly in the external AI tool and request original prose with verified references.
4. Import JSON or Markdown. JSON follows the schema in lib/content.ts; the prompt builder emits a complete shape. Markdown uses current editor metadata; update it before saving.
5. Edit title/slug/taxonomy/summary/body/recall. Use the structured editor for references and questions, then Apply structured changes.
6. Save draft. Submit for review. Verify claims, original wording, clinical accuracy, every answer and reference support. Attest and approve/publish.
7. Open the topic permalink. Test the questions and related concepts. Corrections return the content to draft and preserve revision history.

## Deployment and local development

The hosted instance uses `.openai/hosting.json` with the exact registered project ID and logical bindings `DB` and `BUCKET`. Sites provisions hosted storage, applies committed SQL migrations and deploys the built Worker. No API keys are needed. Preserve owner-private audience.

Use Node >=22.13. Run `npm ci`, `npm run db:generate` after schema changes, and `npm run build`. The Sites build helper is preferred in the connected workflow. To apply local migrations after a build, follow the starter README command with `--config dist/server/wrangler.json --persist-to .wrangler/state --local --file drizzle/<migration>.sql`. Run `npm run dev` and use the loopback sign-in route for the development identity. Local and hosted databases are separate.

For publication, run the Sites source workflow helper with its short-lived repository credential over hidden stdin. It commits/pushes source and packages the build. Deploy the exact pushed commit and returned archive using save_version_and_deploy_private. Never store repository tokens in source or documentation. See starter README for local binding behavior.

## Security and operational work before a public launch

Add explicit server-enforced roles, invited memberships and immutable review events before changing the audience. Split learner/public read APIs from editorial APIs. Introduce rate limits, storage quotas, malware/file-signature scanning, deletion/retention tooling, backups and restore drills. Set an upload gateway byte limit (the MVP checks content length and parsed file size; chunked requests still need infrastructure limits). Add CSRF tokens if cross-origin deployment topology changes; current writes validate request origin. Private downloads use attachment, no-store and nosniff headers.

The sample is not a substitute for review by a qualified medical educator. Add correction reporting, review due dates, uncertainty labels and explicit retraction/version policies before student release. Avoid unsupported treatment recommendations. The interface uses system fonts and makes no third-party font requests.

## Next logical phases

1. Pilot acceptance: validate hosted save/upload/approval/progress round-trips, recruit medical reviewer, replace sample with approved original content, establish content/MCQ quality rubric.
2. Editorial scale: normalized taxonomy, Tiptap, rich tables/flowcharts, original illustration uploads, citation insertion/verification, true roles, audit controls, robust transactional revision writes and PostgreSQL search if adopting Supabase.
3. Student release: public reviewed catalogue with SEO, student accounts, revision analytics, accessibility audit, search ranking, measured performance, independent clinical audit and backups.
4. Expansion: spaced repetition, flashcards, exam mapping, question banks, mock tests, optional premium entitlements, optional metered AI and a versioned integration API for TriagePG.

## Acceptance checks

Validate import rejection for malformed JSON, three/five options, out-of-range answers and unsafe URLs. Test draft → review → published and that direct draft → published is rejected. Test concurrent stale saves. Test source access under a different identity, anonymous writes, cross-origin writes and oversized files. Confirm every distractor explanation, score and incorrect-only retry. Exercise bookmarks and revision state after reload. Test desktop/mobile/dark-mode layouts and keyboard focus. Re-run these flows against hosted storage before broadening access.

## Interface principles

Open directly to the notes. Use one navigation and one subject filter. Retain medical review status and source attribution; remove marketing, duplicate headings, decorative statistics and nonfunctional controls. Use native labels, inputs, selects, radio groups, links, landmarks and visible focus for people and browser agents. Keep errors beside the page and actions tied to the relevant state. Visual references and questions are validated on Save or Preview, with no separate apply step. Removing a reference renumbers surviving citations and flags missing ones for repair before publication. Keep storage, authentication, API contracts and deployment unchanged.

## Encyclopedia navigation update

The reading page adopts subject/system/topic navigation and separate notes/diagram views inspired by the navigation patterns at https://anatomy.app/encyclopedia/terms. No Anatomy.app prose or imagery is included. Navigation derives from existing published articles, and breadcrumb links carry real subject/system filters into the library. The contents panel highlights the current section, collapses on mobile, and can switch from the diagram back to a section in the notes. Numbered citations link to their matching reference, with unknown citation numbers left as text. The original SVG diagram can be opened in a native modal with keyboard dismissal and focus restoration. Switching notes/diagram preserves question selections and scores. New behavior is client-side; the database, authentication, API contracts and dependencies are unchanged.

## Study and editor release

- **Manage → Editor**: compose with heading, paragraph, list, table, image and linear flowchart blocks. Add citations and questions in native forms. Markdown and JSON imports remain available. Original/licensed PNG, JPEG and WebP illustrations use a separate R2 prefix and database table; private source uploads are never rendered as article images.
- **Manage → Review**: view articles awaiting approval or due for re-review, record a named assignment and next review date, and resolve correction reports. Publishing records the signed-in approver and approval time. Missing citations block publishing. Reviewer assignments describe workflow and do not grant access; this pilot remains owner-private.
- **Revision → Due, Missed and Flashcards**: verified question answers are recorded on the server. Missed questions retain the version of the question that was answered. A correct retry clears the missed item. Recall ratings schedule topics and cards. Approved Rapid Recall content generates editable cards; manual cards are also supported.
- **Reading**: a wider fluid column, full-width focus view, topic/section navigation, and a diagram study mode with hidden labels and individual reveal. Download notes as standalone HTML with embedded illustrations, without network dependencies or executable scripts. Offline exports are reading snapshots, not a synchronized offline question bank.
- **Search**: synonym-aware matching and related topics across subjects use the existing catalogue; no external service is needed.

### Additional storage and verification

`attempts` stores submitted answers and question snapshots; `mistakes` stores unresolved misses; `cards` stores private decks and next review times; `corrections` stores the issue and resolution; `media` stores metadata for approved-for-use illustration uploads. Progress stores the next due date and recall interval. Apply the committed `0001_flaky_brood.sql` migration after the initial migration. Existing articles and study progress remain readable.

With the local server running on port 5173, run `node --experimental-strip-types scripts/acceptance.mjs` for the original integration tests and `node --experimental-strip-types scripts/learning-acceptance.mjs` for the new learning and review checks. The tests create local fixtures. The browser checks cover wider reading, mobile overflow, visual tables and flowcharts, missed-question retry, diagram recall and actual HTML downloads. The production build does not require any additional packages or external API keys.
