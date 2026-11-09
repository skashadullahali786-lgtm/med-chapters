import { z } from "zod";
export const subjects = [
  "Anatomy",
  "Physiology",
  "Biochemistry",
  "Pathology",
  "Pharmacology",
  "Microbiology",
  "Forensic Medicine",
  "Community Medicine",
  "ENT",
  "Ophthalmology",
  "Medicine",
  "Surgery",
  "Obstetrics & Gynaecology",
  "Paediatrics",
  "Orthopaedics",
  "Dermatology",
  "Psychiatry",
  "Anaesthesiology",
  "Radiology",
];
const safeUrl = z
  .string()
  .url()
  .refine((v) => v.startsWith("https://"), "Use an HTTPS reference");
export const chapterFlashcardSchema = z.object({
  front: z.string().trim().min(3).max(1000),
  back: z.string().trim().min(3).max(3000),
});
export const articleSchema = z.object({
  formattingPreference: z.literal("compact_high_yield").default("compact_high_yield"),
  flashcards: z.array(chapterFlashcardSchema).max(30).optional(),
  assignedReviewer: z.string().max(120).default(""),
  reviewDueAt: z
    .string()
    .refine((v) => !v || /^\d{4}-\d{2}-\d{2}$/.test(v), "Use YYYY-MM-DD")
    .default(""),
  title: z.string().min(5).max(160),
  slug: z
    .string()
    .regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/)
    .max(120),
  subject: z.enum(subjects as [string, ...string[]]),
  system: z.string().min(1).max(100),
  topic: z.string().min(1).max(100),
  subtopic: z.string().max(100).default(""),
  /** Slugs of topics a reader should know first ("Builds on"). Optional; v1 imports omit it. */
  prerequisites: z
    .array(
      z
        .string()
        .regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/)
        .max(120),
    )
    .max(8)
    .optional(),
  summary: z.string().min(10).max(500),
  body: z.string().min(30).max(50000),
  pearls: z.array(z.string().max(600)).max(12),
  references: z
    .array(
      z.object({
        title: z.string().min(1).max(300),
        url: safeUrl,
        pmid: z.string().regex(/^\d+$/).optional(),
        doi: z.string().max(150).optional(),
        isbn: z.string().max(30).optional(),
        edition: z.string().max(60).optional(),
        chapter: z.string().max(100).optional(),
        pages: z.string().max(60).optional(),
      }),
    )
    .max(30),
  mcqs: z
    .array(
      z.object({
        /** Optional shared patient scenario; consecutive questions may reuse the same case. */
        case: z.string().trim().max(1500).optional(),
        question: z.string().min(10).max(1500),
        /** Optional picture for image-based questions: a library image or an https URL. */
        image: z
          .string()
          .trim()
          .max(400)
          .regex(/^(\/api\/media\?id=[0-9a-f-]{36}|https:\/\/\S+)$/)
          .optional(),
        options: z.array(z.string().min(1).max(500)).length(4),
        answer: z.number().int().min(0).max(3),
        explanations: z.array(z.string().min(5).max(1200)).length(4),
        clue: z.string().min(5).max(500),
        trap: z.string().min(5).max(500),
        takeaway: z.string().min(5).max(500),
      }),
    )
    .max(10),
});
export type Article = Omit<z.infer<typeof articleSchema>, "formattingPreference"> & {
  formattingPreference?: "compact_high_yield";
  id?: string;
  status?: string;
  version?: number;
  updatedAt?: string;
  reviewer?: string;
  reviewedAt?: string;
};
export const seed: Article = {
  title: "The external ear: anatomy that matters",
  slug: "external-ear",
  subject: "ENT",
  system: "Ear",
  topic: "External ear",
  subtopic: "Applied anatomy",
  summary: "Connect the landmarks of the pinna to the clinical clues in your next ear examination.",
  body: "## Start with the map\nThe external ear includes the auricle, external auditory canal and lateral tympanic membrane. [1]\n\n## Pinna landmarks\nThe helix forms the outer rim. The antihelix lies inside it; the concha leads toward the canal. The tragus lies anterior to the opening. The lobule contains no cartilage. [1]\n\n## From structure to examination\nCanal inflammation often produces pain when the tragus is pressed or the pinna is moved. This finding points toward otitis externa. [2]\n\n## Clinical reasoning\nLocalize first: tenderness with manipulation suggests a canal process. Interpret this alongside the history and otoscopic findings rather than using one sign alone. [2]",
  pearls: [
    "Identify the concha before tracing the canal.",
    "Lobule: soft tissue without cartilage.",
    "Tragal tenderness is a localization clue, not a complete diagnosis.",
  ],
  references: [
    {
      title: "External Ear Anatomy · StatPearls",
      url: "https://www.ncbi.nlm.nih.gov/books/NBK470359/",
      pmid: "29262017",
    },
    {
      title: "External Otitis (Acute) · Merck Manual Professional",
      url: "https://www.merckmanuals.com/professional/ear-nose-and-throat-disorders/external-ear-disorders/external-otitis-acute",
    },
  ],
  mcqs: [
    {
      question: "Which part of the auricle lacks cartilage?",
      options: ["Helix", "Antihelix", "Lobule", "Tragus"],
      answer: 2,
      explanations: [
        "The helix has a cartilaginous framework.",
        "The antihelix is a cartilage fold.",
        "The lobule is soft tissue without cartilage.",
        "The tragus is supported by cartilage.",
      ],
      clue: "Distinguish the soft lower part from the folds.",
      trap: "Concha and lobule are different landmarks.",
      takeaway: "The lobule lacks cartilage. [1]",
    },
    {
      question:
        "A swimmer has an inflamed canal and pain on pressing the tragus. Which site best explains this finding?",
      options: ["External auditory canal", "Cochlea", "Auditory cortex", "Eustachian tube"],
      answer: 0,
      explanations: [
        "Canal inflammation commonly causes tragal tenderness.",
        "The cochlea is in the inner ear.",
        "The auditory cortex does not cause local tragal tenderness.",
        "The Eustachian tube connects the middle ear and nasopharynx.",
      ],
      clue: "Pain follows manipulation of the external ear.",
      trap: "Do not infer middle-ear disease from ear pain alone.",
      takeaway: "Use examination findings to localize. [2]",
    },
    {
      question: "Which auricular depression leads toward the external auditory canal?",
      options: ["Helix", "Concha", "Lobule", "Antihelix"],
      answer: 1,
      explanations: [
        "The helix is the outer rim.",
        "The concha is the depression leading to the canal.",
        "The lobule forms the soft inferior part.",
        "The antihelix is an internal fold.",
      ],
      clue: "Follow the bowl-shaped depression.",
      trap: "A rim is not a depression.",
      takeaway: "Concha → canal. [1]",
    },
  ],
  assignedReviewer: "",
  reviewDueAt: "",
  status: "sample",
  version: 1,
};
