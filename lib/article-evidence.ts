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
  .max(30);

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
