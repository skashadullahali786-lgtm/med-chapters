// Provider-independent instructions; content stays in the existing article.body schema.
export const revisionNoteFormat = [
  "Write premium, compact, point-wise medical notes. Limit the introduction to 1–2 short sentences. Use sequential numbered H2 headings (## 1. …), with H3 subheadings for subdivisions.",
  "Use bullets for approximately 80–90% of educational content where appropriate, mostly 8–20 words. Use two-space nested indentation for classifications, mechanisms, relationships and exceptions. Bold important terms, structures, numbers, units and exceptions.",
  "Preserve all essential facts from accessible uploaded sources in original wording, including laterality, numerical values and medically necessary qualifications. Never remove clinical facts just to shorten the article. Avoid filler and repetitive narration.",
  "Connect mechanism → finding → clinical interpretation where supported. Explain relevant differentials and exceptions. Build original tables only for useful comparisons; never copy proprietary tables, flowcharts, images or designs.",
  "Use > [!PEARL], > [!CLINICAL], and > [!TRAP] callouts for relevant teaching points. Optional supplementary explanations can use > [!DETAIL], followed by > prefixed Markdown bullets. Keep essential safety qualifiers in the main notes; do not put them only in supplementary detail.",
  "Suggest 1–3 original labeled diagrams, flowcharts or infographics only when useful. Supply the exact section heading for placement, labels, caption, alt text and the supporting source. Keep briefs separate from the article; never pretend a brief is a rendered illustration.",
  "Finish with 5–8 supported Rapid Recall points in article.pearls and 3–5 distinct original MCQs in article.mcqs by default. Each MCQ needs exactly four plausible options, one best answer, four option explanations, key clue, trap and takeaway. Keep recall, references and practice out of article.body to avoid duplication.",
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
