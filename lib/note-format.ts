// Provider-independent instructions; content stays in the existing article.body schema.
export const revisionNoteFormat = [
  "Write premium, compact, point-wise medical notes that teach the topic step by step in the teaching blueprint order below. This is a structured notes library, not a blog: no narrative introduction, no conclusion paragraph. Use sequential numbered H2 headings (## 1. …), with H3 subheadings for subdivisions such as type, site or age group.",
  "Make every topic fast to scan. ## 1. Overview starts with a one-line definition, then a > [!KEY] box with the 3–5 must-know points. Open every later H2 with one **bold** line stating that section's core idea, then bullets. Keep one idea per bullet.",
  "Use bullets for approximately 80–90% of educational content where appropriate, mostly 8–20 words. Use two-space nested indentation for classifications, mechanisms, relationships and exceptions. Bold important terms, structures, numbers, units and exceptions.",
  "Preserve all essential facts from accessible uploaded sources in original wording, including laterality, numerical values and medically necessary qualifications. Never remove clinical facts just to shorten the article. Avoid filler and repetitive narration.",
  "Connect mechanism → finding → clinical interpretation where supported. Explain relevant differentials and exceptions. Build original tables only for useful comparisons; never copy proprietary tables, flowcharts, images or designs.",
  "Use > [!KEY] (once, in the Overview), > [!PEARL], > [!CLINICAL], > [!TRAP] and > [!MNEMONIC] callouts for relevant teaching points, followed by > prefixed Markdown. Use at most one or two callouts per section. Mnemonics must be original and must not be the only place a fact appears. Optional supplementary explanations can use > [!DETAIL]. Keep essential safety qualifiers in the main notes; do not put them only in supplementary detail.",
  "Add original visuals where they teach better than text, typically 2–4 per topic, using the native formats the reader draws: a ```tree fence for classifications (one node per line, two-space indentation per level, short labels, at most 4 levels and about 25 nodes); a ```flow fence for a linear mechanism or sequence (3–8 short steps, one per line); and Markdown tables for comparisons and test → finding → interpretation. Put each visual inside the section it explains, and keep every fact in it also present in that section's bullets.",
  "For anything the native formats cannot show (anatomy, histology, imaging, branching algorithms), suggest 1–3 original labeled illustrations separately: section heading for placement, labels, caption, alt text and the supporting source. Keep briefs out of the article; never pretend a brief is a rendered illustration.",
  "Finish with 5–8 supported Rapid Recall points in article.pearls and 3–5 distinct, high-quality original MCQs in article.mcqs by default. Each MCQ tests a different section, prefers application over recall (use a short clinical or laboratory vignette for clinical topics), has exactly four homogeneous, plausible options with one best answer, and never uses 'all/none of the above' or negative stems without emphasis. Give four option explanations, a key clue, trap and takeaway. Keep recall, references and practice out of article.body to avoid duplication.",
  "Use numbered claim-level citations linked to article.references. Verify metadata and legitimate HTTPS links from sources actually accessed. Never invent citations, pages, DOI, PMID, ISBN, exam years or PYQ attribution. Citation presence does not verify a claim.",
  "Before returning, check sequence, essential coverage, nested lists, duplicates, rectangular comparison tables, citations, four unique MCQ options and answer consistency. Report missing evidence, contradictions, doses, criteria and management uncertainties separately for human medical review. Return an unpublished draft; do not claim medical approval.",
].join("\n");

export function topicStructure(subject: string, topic: string) {
  const foundations: Record<string, string> = {
    Anatomy:
      "Orientation → boundaries/layers → contents and relations → blood supply/innervation → applied localization and exceptions",
    Physiology:
      "Core function → normal sequence and regulation → mechanisms → measurements → applied disturbances",
    Biochemistry:
      "Function/location → pathway and regulation → cofactors → defects → laboratory and clinical correlations",
    Pathology:
      "Definition → causes → pathogenesis → gross/microscopic changes → clinical consequences → differentials",
    Pharmacology:
      "Class → mechanism → actions/uses → pharmacokinetics → adverse effects/interactions → contraindications",
    Microbiology:
      "Agent → transmission → pathogenesis → clinical patterns → specimen/diagnosis → prevention and supported treatment",
    "Forensic Medicine":
      "Definition → classification → findings → interpretation → limitations and jurisdiction-specific legal relevance",
    "Community Medicine":
      "Definition → epidemiology → risk factors → prevention → measures/programmes → interpretation and limitations",
    Radiology:
      "Modality and orientation → normal landmarks → imaging signs → interpretation → differentials and pitfalls",
    Anaesthesiology:
      "Principle → assessment → preparation → procedure/monitoring → complications and supported responses",
  };
  const clinical =
    "Definition → classification/causes → mechanism → clinical features and red flags → investigations with reasoning → differentials → evidence-supported management → complications";
  const pattern = /(?:approach|algorithm|evaluation|assessment)/i.test(topic)
    ? "Clinical starting point → immediate concerns → stepwise assessment → interpretation and branching decisions → differentials → supported next steps and exceptions"
    : (foundations[subject] ?? clinical);
  return `Subject/topic structure: ${pattern}. Adapt to ${subject}: ${topic || "the selected topic"}. These are coverage prompts, not mandatory headings; omit inapplicable sections and flag unsupported essential concepts rather than inventing them.`;
}
