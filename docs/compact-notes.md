# Compact medical notes

The existing version-1 import schema, D1 records, private media, review workflow and original imports are preserved. No migration or AI API is required. The external ChatGPT/Claude/Gemini prompt in Manage → Prompt uses shared rules in `lib/note-format.ts`. It chooses an adaptable sequence for the subject and topic, requests original source-grounded notes, and explicitly requires medical review.

## Authoring

- Store educational Markdown in `article.body`. Use `## 1. …` headings and `###` subdivisions.
- Use two-space nested bullets, bold terms, and comparison tables with matching column counts.
- Use `[1]` citations pointing to the corresponding item in `article.references`.
- Use `> [!PEARL]`, `> [!CLINICAL]`, `> [!TRAP]` for teaching blocks, followed by quoted Markdown.
- Optional supplementary explanations use `> [!DETAIL]`, followed by quoted bullets. High-Yield leaves these expandable; Detailed Explanation opens them. Essential facts, red flags, doses, exceptions and safety qualifications belong in the main notes as well.
- Put 5–8 recall points in `article.pearls`, 3–5 original questions in `article.mcqs`, and references in their dedicated arrays. These defaults are editorial guidance rather than destructive schema constraints.
- Keep illustration briefs separate from rendered images. Describe placement, labels, source, caption and alt text. Uploaded figures must be original or permitted; private source photographs stay private.

## Structured topics (teaching blueprints)

Med Chapters is a structured notes library, not a blog. Every topic follows a teaching sequence chosen by topic type (`lib/topic-blueprints.ts`): disease/condition, process/mechanism, clinical syndrome, tumour/neoplasm, drug/class, organism, anatomical region, physiological function and clinical approach. Manage → Prompt detects the type from the subject and topic name (for example *Teratoma* → tumour, *Nephrotic syndrome* → syndrome, *Cellular injury* → process). Editors can override it, and the builder shows the resulting sequence. Each blueprint opens with **Overview** (a one-line definition plus a Key Concept box) and closes with **Exam focus**, followed by Rapid Recall and 3–5 practice questions. Sections are coverage prompts: the prompt tells the AI to rename, merge or omit them and never to fill a section with invented content.

The sequence is inspired by the topic organisation of MedNotes and PrepLadder (definition → types → causes → mechanism → features by site → diagnosis → treatment → exam pearls). No text, tables, artwork or visual design are taken from them.

### Native visuals

Original visuals are written as editable text in the Markdown body and drawn by the reader, editor and offline export:

- ```` ```tree ```` is a classification tree. Use one node per line and two spaces of indentation per level (bullets optional). Keep it to about 4 levels and 25 nodes.
- ```` ```flow ```` is a linear sequence or mechanism, one step per line (3–8 steps).
- Markdown tables are for comparisons and test → finding → interpretation.

Every fact in a visual must also appear in that section's bullets. Branching algorithms, anatomy, histology and imaging still use separately supplied original or licensed images.

### Labelled diagrams and image credits

- A ```` ```diagram ```` block holds an uploaded original or licensed image and numbered labels: `image: /api/media?id=…`, `caption: …`, `credit: …`, then one `x, y | Label` line per label (x and y are percentages). Editors upload the image and click it to place labels (Blocks or Document view → More blocks → Labelled diagram). Readers can study the labels or use **Test me**, which hides them and asks for each structure in turn (image occlusion with a first-try score).
- Ordinary images carry their source and licence in the Markdown title: `![Caption](/api/media?id=… "Original illustration")`. The editors have a **Source and licence** field. Review advises when a credit is missing or when a diagram has fewer than two labels. ZIP imports read the credit from `visual_captions.json` (`[{"file", "after_heading", "caption", "credit"}]`); older caption files without a credit still import.

### Clinical cases

A ```` ```case ```` block contains a short invented scenario, then steps. Each step is a `? question` line followed by an `= answer` line, and answers may continue on following lines. Readers reveal one step at a time. MCQs may also share a scenario in an optional `case` field; repeat the identical text across 2–3 questions to make a linked set, and the practice tile shows it above each question ("Same case, continued").

### Connections between chapters

Link to another topic inside notes with `[[topic-slug]]` or `[[topic-slug|label]]`. Only published topics become links; others show as plain text until published. The optional `prerequisites` field (Article details → Builds on) lists topics to study first. Each topic then shows **Builds on** under its title, and **Leads to** / **Mentioned in** at the end, worked out automatically from other topics' prerequisites and links. The prompt builder gives the AI the list of existing slugs and forbids invented ones.

### Quick-revision sheet

The reader's revision-sheet button shows a one-page sheet assembled from the topic itself, without new text or summaries: each section's bold takeaway line, the Key Concept, Pearl, Clinical, Trap and Mnemonic boxes, tables, trees, flowcharts and labelled diagrams, then Rapid Recall and the question takeaways. **Print or save PDF** prints it without the site navigation.

### Callouts

`> [!KEY]` (Key Concept, once in the Overview), `> [!PEARL]`, `> [!CLINICAL]`, `> [!TRAP]`, `> [!MNEMONIC]` (original memory aids only) and `> [!DETAIL]` (optional supplementary explanation).

### Advisory checks

Review findings also suggest a Key Concept box, a tree or table for classification/types/causes sections without one, replacement of "all/none of the above" options, and the expected teaching sequence for the topic type. These are advisories, not publication blocks.

## Reading

The topic header shows the section count, reading time and a link to the practice questions, and a thin bar shows reading progress. Each topic ends with Rapid Recall and then practice questions, followed by references, the correction report and related topics. H2 sections are independently collapsible, numbered visually for legacy notes, and expanded initially. The contents links reopen enclosing sections before scrolling. H3 subdivisions remain attached to their H2. Collapse/expand, font size, spacing, dark mode, focus, highlights and the separate interactive practice section are available. High-Yield never deletes text; optional detail remains one click away. Display preferences are stored locally. Existing body strings and saved versions are not rewritten.

Tables scroll horizontally within the article. Private imported illustrations open in an accessible native dialog with zoom, scrolling and Escape-to-close. Offline notes include the complete detail text and nested callout formatting.

## Checks and review

Schema checks reject invalid question shapes, answer indices and unsafe reference URLs. Drafts remain editable even when content checks fail. Blocking publication issues include invalid citation numbers, repeated questions/options, citation placeholders, placeholder reference metadata, duplicate source URLs and malformed comparison tables.

Dose/criterion/algorithm detection scans notes, recall, flashcards and MCQs, and prioritizes management/criteria sections. It is a heuristic, not medical verification. The review panel flags matched claim lines. Before publication, each flagged line needs an exact claim entry (ignoring Markdown emphasis, leading bullet and citation numbers) with status Verified, a source and a locator. Editors must verify that the cited source actually supports the claim. Other recorded evidence must also be resolved under the existing review gates. A valid citation, URL or evidence entry does not automatically establish clinical truth.

Advisory findings cover numbering, paragraph length, point-wise structure, duplicate passages, recall/question counts, uncited blocks, illustrations and essential source coverage. They do not discard facts or automatically invent missing content. Reviewers still assess completeness, clinical ambiguity, contradictions, current guidance, rights and claim-level support. Imports ignore embedded publication status and enter the editor as drafts; the server requires review submission and explicit medical approval to publish.

## Verification

- `npm run test:notes` — runs both offline regression suites.
- `node scripts/compact-notes-test.mjs` — existing Markdown/editor/offline regression coverage.
- `node scripts/notes-engine-test.mjs` — section boundaries, legacy content, nested/continued lists, tables, detail views, citation rendering, evidence gates, prompts and image-dialog markup.
- `node scripts/notes-engine-test.mjs --api` — requires the local mock-auth preview (default port 5175; override `MED_TEST_ORIGIN`). Creates one disposable draft, verifies review/publication blocking, checks absence from the published library and moves the fixture to Trash. Never publishes it.
- Full TypeScript check and browser checks at desktop/mobile widths complete local validation.

Structural inspiration only: the linked MedNotes topic organization and PrepLadder section progression. No proprietary article text, table, illustration or visual design is imported into the product.

## Editing in the document view

The default editor now displays editable notes with the reader's typography, rendered bold text, nested bullets, callouts and tables. Click directly into a heading, paragraph, bullet or table cell. The toolbar inserts text, headings, lists, photos and tables after the active block. Bold works with a selection or Cmd/Ctrl+B. Tab and Shift+Tab change list indentation. Citation insertion uses the selected references.

Photos retain the permission check and private upload workflow. Table rows and columns can be added in place. Block move/remove controls appear on hover or keyboard focus. Blocks mode retains the detailed structural controls, and Markdown remains available. Switching views keeps edits in the same draft. Title and summary use the reading layout; taxonomy and URL fields are under Article details.

Read-only preview has an Edit article action. Save draft and medical review/publishing remain explicit actions. There is no automatic publication. Clipboard paste inserts plain text; formatted content should use the Markdown/JSON import workflow. HTML is escaped on rendering and browser edits are converted back to supported Markdown. Unusual complex content nested inside a callout remains as editable Markdown rather than being silently discarded.

`node scripts/document-editor-test.mjs` checks browser-generated nested-list shapes, inline qualifiers/citations, line boundaries and unsafe markup handling. Browser QA also covers direct table edits, selection bold, citation insertion, list typing/indentation, photo permissions and mobile layout. `npm run test:notes` includes this suite.
