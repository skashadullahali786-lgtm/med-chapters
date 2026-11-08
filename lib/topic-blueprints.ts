/*
 * Teaching blueprints: the logical order in which a topic should be taught.
 *
 * A blueprint is a coverage-and-sequence plan, not medical content. The AI prompt asks for these
 * sections in this order (renamed, merged or omitted to fit the topic); review findings compare
 * drafts against the same plan. Visual hints name the native, editable formats the reader draws:
 * `tree` (classification), `flow` (linear mechanism or sequence) and `table` (comparison).
 */

export type Visual = "bullets" | "tree" | "flow" | "table" | "steps";
export type BlueprintSection = { heading: string; covers: string; visual: Visual };
export type Blueprint = { label: string; useFor: string; sections: BlueprintSection[] };

const examFocus: BlueprintSection = {
  heading: "Exam focus",
  covers:
    "Commonly confused pairs, exceptions and traps (TRAP), one original mnemonic only if it genuinely helps (MNEMONIC), and integration with related topics. Do not repeat Rapid Recall.",
  visual: "table",
};

export const blueprints = {
  disease: {
    label: "Disease / condition",
    useFor: "A specific disease, e.g. an infection or chronic disorder",
    sections: [
      {
        heading: "Overview",
        covers:
          "One-line definition, why it matters, and a KEY box with the 3–5 must-know points. Epidemiology only where it changes recognition or management.",
        visual: "bullets",
      },
      {
        heading: "Classification / types",
        covers: "Accepted types and their basis.",
        visual: "tree",
      },
      {
        heading: "Aetiology and risk factors",
        covers: "Causes, predisposing factors, transmission where relevant.",
        visual: "bullets",
      },
      {
        heading: "Pathogenesis",
        covers: "Step-by-step mechanism linking cause → tissue change → clinical feature.",
        visual: "flow",
      },
      {
        heading: "Morphology",
        covers: "Gross and microscopic findings when the subject teaches them.",
        visual: "table",
      },
      {
        heading: "Clinical features",
        covers:
          "Symptoms and signs, split into H3 subsections by type, site or age group where they differ. Red flags in a CLINICAL box.",
        visual: "bullets",
      },
      {
        heading: "Investigations and diagnosis",
        covers:
          "Test → expected finding → interpretation; diagnostic criteria with their source and date.",
        visual: "table",
      },
      {
        heading: "Differential diagnosis",
        covers: "Distinguishing features against the closest mimics.",
        visual: "table",
      },
      {
        heading: "Management",
        covers:
          "Stepwise: general measures → specific treatment → special groups. Name the guideline, jurisdiction and year for every recommendation; omit unsupported doses.",
        visual: "steps",
      },
      {
        heading: "Complications and prognosis",
        covers: "Important complications, prognostic factors, follow-up.",
        visual: "bullets",
      },
      examFocus,
    ],
  },
  process: {
    label: "Process / mechanism",
    useFor: "A general pathological or physiological process, e.g. cell injury, inflammation",
    sections: [
      {
        heading: "Overview",
        covers: "Definition, significance, and a KEY box with the 3–5 must-know points.",
        visual: "bullets",
      },
      { heading: "Causes / triggers", covers: "Grouped causes or stimuli.", visual: "tree" },
      {
        heading: "Mechanism",
        covers:
          "The process in sequence, one event per step, including reversible vs irreversible points.",
        visual: "flow",
      },
      {
        heading: "Types and patterns",
        covers: "Each type with defining features; compare them side by side.",
        visual: "table",
      },
      {
        heading: "Morphology",
        covers: "Characteristic gross and microscopic changes.",
        visual: "bullets",
      },
      {
        heading: "Outcomes and clinical correlation",
        covers: "Consequences, examples in disease, and how findings are interpreted clinically.",
        visual: "bullets",
      },
      examFocus,
    ],
  },
  syndrome: {
    label: "Clinical syndrome",
    useFor: "A syndrome defined by a cluster of features, e.g. nephrotic syndrome",
    sections: [
      {
        heading: "Overview",
        covers:
          "Definition and defining criteria (with source and date), and a KEY box with the must-know points.",
        visual: "bullets",
      },
      {
        heading: "Causes",
        covers: "Primary vs secondary, and by age group where the spectrum differs.",
        visual: "tree",
      },
      {
        heading: "Pathophysiology",
        covers: "How the core defect produces each defining feature.",
        visual: "flow",
      },
      { heading: "Clinical features", covers: "Presentation and red flags.", visual: "bullets" },
      {
        heading: "Investigations",
        covers: "Confirming the syndrome, then finding the cause: test → finding → interpretation.",
        visual: "table",
      },
      {
        heading: "Key causes compared",
        covers: "The important underlying causes side by side.",
        visual: "table",
      },
      {
        heading: "Management",
        covers:
          "General → cause-specific → complications, with guideline, jurisdiction and year. Omit unsupported doses.",
        visual: "steps",
      },
      {
        heading: "Complications",
        covers: "Important complications and their basis.",
        visual: "bullets",
      },
      examFocus,
    ],
  },
  neoplasm: {
    label: "Tumour / neoplasm",
    useFor: "A tumour or tumour group, e.g. teratoma",
    sections: [
      {
        heading: "Overview",
        covers: "Definition, cell of origin, and a KEY box with the must-know points.",
        visual: "bullets",
      },
      {
        heading: "Classification",
        covers: "Types and subtypes, including benign vs malignant forms.",
        visual: "tree",
      },
      {
        heading: "Epidemiology and sites",
        covers: "Age groups and common sites only where they aid recognition.",
        visual: "bullets",
      },
      {
        heading: "Pathogenesis and genetics",
        covers: "Origin and key molecular or genetic changes.",
        visual: "flow",
      },
      { heading: "Morphology", covers: "Gross and microscopic features.", visual: "table" },
      {
        heading: "Clinical features",
        covers: "Presentation, split into H3 subsections by site where it differs.",
        visual: "bullets",
      },
      {
        heading: "Diagnosis",
        covers: "Imaging, tumour markers and histology: test → finding → interpretation.",
        visual: "table",
      },
      {
        heading: "Staging and grading",
        covers: "Only where an accepted system applies; name it.",
        visual: "bullets",
      },
      {
        heading: "Management and prognosis",
        covers: "By site or stage, with guideline, jurisdiction and year.",
        visual: "steps",
      },
      examFocus,
    ],
  },
  drug: {
    label: "Drug / drug class",
    useFor: "A drug or class",
    sections: [
      {
        heading: "Overview",
        covers: "Class, prototype members, and a KEY box with the must-know points.",
        visual: "bullets",
      },
      { heading: "Classification", covers: "Subgroups and members.", visual: "tree" },
      {
        heading: "Mechanism of action",
        covers: "Target → effect → clinical result.",
        visual: "flow",
      },
      {
        heading: "Pharmacokinetics",
        covers: "Only clinically relevant absorption, metabolism, elimination points.",
        visual: "bullets",
      },
      { heading: "Uses", covers: "Indications with their evidence source.", visual: "bullets" },
      {
        heading: "Adverse effects and interactions",
        covers: "Important and characteristic effects; key interactions.",
        visual: "table",
      },
      {
        heading: "Contraindications and precautions",
        covers:
          "Including pregnancy, children, renal/hepatic impairment where supported. Omit unsupported doses.",
        visual: "bullets",
      },
      examFocus,
    ],
  },
  organism: {
    label: "Organism",
    useFor: "A bacterium, virus, fungus or parasite",
    sections: [
      {
        heading: "Overview",
        covers: "Classification, key properties, and a KEY box with the must-know points.",
        visual: "bullets",
      },
      {
        heading: "Morphology and properties",
        covers: "Structure, staining, culture.",
        visual: "table",
      },
      { heading: "Transmission", covers: "Reservoir, route, risk groups.", visual: "bullets" },
      {
        heading: "Pathogenesis",
        covers: "Virulence factors and mechanism of disease.",
        visual: "flow",
      },
      { heading: "Clinical syndromes", covers: "Diseases caused, by system.", visual: "tree" },
      {
        heading: "Laboratory diagnosis",
        covers: "Specimen → method → interpretation.",
        visual: "table",
      },
      {
        heading: "Treatment and prevention",
        covers: "With guideline, jurisdiction and year; vaccines and control measures.",
        visual: "bullets",
      },
      examFocus,
    ],
  },
  anatomy: {
    label: "Anatomical region / structure",
    useFor: "A region, organ or structure",
    sections: [
      {
        heading: "Overview",
        covers: "Orientation, and a KEY box with the must-know points.",
        visual: "bullets",
      },
      {
        heading: "Boundaries and parts",
        covers: "Boundaries, layers, subdivisions.",
        visual: "tree",
      },
      { heading: "Contents and relations", covers: "Contents and key relations.", visual: "table" },
      {
        heading: "Blood supply, nerve supply and lymphatics",
        covers: "Sources and courses.",
        visual: "table",
      },
      { heading: "Development", covers: "Only where it explains anomalies.", visual: "flow" },
      {
        heading: "Applied anatomy",
        covers: "Clinical correlations, injuries and their localising signs.",
        visual: "bullets",
      },
      examFocus,
    ],
  },
  physiology: {
    label: "Physiological function",
    useFor: "A normal function, cycle or control system",
    sections: [
      {
        heading: "Overview",
        covers: "Core function and a KEY box with the must-know points.",
        visual: "bullets",
      },
      { heading: "Normal sequence", covers: "The process in order.", visual: "flow" },
      { heading: "Regulation", covers: "Controls and feedback.", visual: "tree" },
      {
        heading: "Measurement and normal values",
        covers: "With units and the source of reference ranges.",
        visual: "table",
      },
      {
        heading: "Applied physiology",
        covers: "Disturbances and their consequences.",
        visual: "bullets",
      },
      examFocus,
    ],
  },
  approach: {
    label: "Clinical approach / algorithm",
    useFor: "An approach to a symptom, sign or result",
    sections: [
      {
        heading: "Overview",
        covers: "Starting point, what must not be missed, and a KEY box with the must-know points.",
        visual: "bullets",
      },
      { heading: "Immediate concerns", covers: "Red flags and urgent actions.", visual: "bullets" },
      { heading: "Causes", covers: "Grouped causes.", visual: "tree" },
      {
        heading: "Stepwise assessment",
        covers: "History → examination → first-line tests, each with what it decides.",
        visual: "flow",
      },
      {
        heading: "Interpreting results",
        covers: "Finding → likely cause → next step.",
        visual: "table",
      },
      {
        heading: "Next steps and referral",
        covers: "With guideline, jurisdiction and year.",
        visual: "steps",
      },
      examFocus,
    ],
  },
} satisfies Record<string, Blueprint>;

export type TopicType = keyof typeof blueprints;
export const topicTypeOptions = [
  "Auto",
  ...Object.values(blueprints).map((blueprint) => blueprint.label),
] as const;

const bySubject: Partial<Record<string, TopicType>> = {
  Anatomy: "anatomy",
  Physiology: "physiology",
  Pharmacology: "drug",
  Microbiology: "organism",
};

/** Best-guess topic type from the subject and topic name; editors can override it. */
export function detectTopicType(subject: string, topic: string): TopicType {
  const name = topic.toLowerCase();
  if (/\b(approach|algorithm|evaluation|assessment)\b/.test(name)) return "approach";
  if (/syndrome\b/.test(name)) return "syndrome";
  if (
    /(oma|omas)\b|carcinoma|tumou?r|neoplasm|sarcoma|lymphoma|leuka?emia|cancer/.test(name) &&
    !/\b(glaucoma|trachoma|hematoma|haematoma|granuloma|atheroma|xanthoma|scotoma|keratoma|condyloma|chalazion)\b/.test(
      name,
    )
  )
    return "neoplasm";
  if (bySubject[subject]) return bySubject[subject]!;
  if (
    /\b(injury|inflammation|repair|healing|necrosis|apoptosis|degeneration|adaptation|thrombosis|embolism|shock|hypersensitivity|immunity|mechanism|pathway|cycle)\b/.test(
      name,
    )
  )
    return "process";
  return "disease";
}

export function resolveTopicType(subject: string, topic: string, choice = "Auto"): TopicType {
  const chosen = (Object.keys(blueprints) as TopicType[]).find(
    (key) => blueprints[key].label === choice,
  );
  return chosen ?? detectTopicType(subject, topic);
}

const visualInstruction: Record<Visual, string> = {
  bullets: "bullets",
  tree: "```tree classification",
  flow: "```flow sequence",
  table: "comparison table",
  steps: "numbered steps",
};

/** The ordered teaching plan as prompt text. */
export function blueprintPrompt(type: TopicType, subject: string, topic: string) {
  const blueprint = blueprints[type];
  return [
    `Teaching blueprint — ${blueprint.label} (${subject}: ${topic || "selected topic"}). Teach in this order as numbered H2 sections. Rename headings to fit the topic, merge or omit sections that do not apply, and never invent content to fill a section; flag missing source support instead.`,
    ...blueprint.sections.map(
      (section, index) =>
        `${index + 1}. ${section.heading} — ${section.covers} Preferred format: ${visualInstruction[section.visual]}.`,
    ),
  ].join("\n");
}
