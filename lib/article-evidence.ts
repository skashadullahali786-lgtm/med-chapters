import { z } from "zod";

export const evidenceStatuses = [
  "Needs review",
  "Verified",
  "Unsupported",
  "Contradicted",
] as const;
export const articleEvidenceSchema = z
  .array(
    z
      .object({
        claim: z.string().trim().min(1).max(1000),
        source: z.string().trim().max(500),
        locator: z.string().trim().max(500),
        status: z.enum(evidenceStatuses),
      })
      .refine((entry) => entry.status !== "Verified" || (!!entry.source && !!entry.locator), {
        message: "A verified claim requires a source and evidence locator.",
      }),
  )
  .max(60);

export type ArticleEvidence = z.infer<typeof articleEvidenceSchema>;

export const retrievalStatuses = ["Retrieved", "Partial", "Unavailable"] as const;
export const sourceRetrievalSchema = z
  .array(
    z
      .object({
        source: z.string().trim().min(1).max(300),
        locator: z.string().trim().max(500),
        status: z.enum(retrievalStatuses),
        gap: z.string().trim().max(1000),
      })
      .superRefine((entry, ctx) => {
        if (entry.status !== "Unavailable" && !entry.locator) {
          ctx.addIssue({ code: "custom", path: ["locator"], message: "Record what was read." });
        }
        if (entry.status === "Unavailable" && entry.locator) {
          ctx.addIssue({
            code: "custom",
            path: ["locator"],
            message: "An unavailable source has no pages read.",
          });
        }
        if (entry.status !== "Retrieved" && !entry.gap) {
          ctx.addIssue({
            code: "custom",
            path: ["gap"],
            message: "Record what could not be read.",
          });
        }
      }),
  )
  .max(30);

export type SourceRetrieval = z.infer<typeof sourceRetrievalSchema>;

/**
 * Evidence rows drafted by the AI alongside a chapter: a top-level "evidence" array in the
 * pasted JSON (or the med-chapters metadata block), or a claim_evidence.json in a ZIP.
 * Every row arrives as "Needs review": only a doctor marks a claim Verified.
 */
export function draftedEvidence(
  raw: string,
  packaged?: unknown,
  /** The chapter's real section names, so "Section: Management" still matches "4. Management". */
  sections: string[] = [],
): ArticleEvidence {
  const plain = (name: string) =>
    name
      .replace(/^\d+[.)]\s*/, "")
      .trim()
      .toLowerCase();
  const known = new Map(sections.map((name) => [plain(name), name]));
  const claimText = (claim: string) => {
    const section = /^Section:\s*(.+)$/i.exec(claim);
    return section ? "Section: " + (known.get(plain(section[1])) ?? section[1].trim()) : claim;
  };
  let list: unknown = packaged;
  if (!Array.isArray(list)) {
    const text = raw.trim();
    const fenced = /^```(?:json|med-chapters)?\s*\n([\s\S]*?)\n```/i.exec(text);
    try {
      const value = JSON.parse(fenced?.[1] ?? text) as { evidence?: unknown };
      list = value?.evidence;
    } catch {
      return [];
    }
  }
  if (!Array.isArray(list)) return [];
  const text = (value: unknown, max: number) =>
    typeof value === "string" ? value.trim().slice(0, max) : "";
  const seen = new Set<string>();
  return list
    .map((entry) => {
      const row = (entry ?? {}) as Record<string, unknown>;
      return {
        claim: claimText(text(row.claim, 1000)),
        source: text(row.source, 500),
        locator: text(row.locator, 500),
        status: "Needs review" as const,
      };
    })
    .filter((row) => row.claim && !seen.has(row.claim) && !!seen.add(row.claim))
    .slice(0, 60);
}
