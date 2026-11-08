import { z } from "zod";

export const suggestionDecisions = ["Pending", "Accepted", "Revised", "Rejected"] as const;
export const suggestionProposal = z.object({
  location: z.string().trim().min(1).max(300),
  finding: z.string().trim().min(1).max(1200),
  proposedChange: z.string().trim().min(1).max(1800),
});

export const reviewSuggestionsSchema = z
  .array(
    suggestionProposal.extend({
      id: z.string().uuid(),
      decision: z.enum(suggestionDecisions),
      note: z.string().trim().max(1200),
    }),
  )
  .max(20)
  .superRefine((entries, ctx) => {
    const ids = new Set<string>();
    entries.forEach((entry, index) => {
      if (ids.has(entry.id))
        ctx.addIssue({ code: "custom", path: [index, "id"], message: "Duplicate suggestion." });
      ids.add(entry.id);
      if ((entry.decision === "Revised" || entry.decision === "Rejected") && !entry.note) {
        ctx.addIssue({
          code: "custom",
          path: [index, "note"],
          message: "Record why the suggestion was revised or rejected.",
        });
      }
    });
  });

export type ReviewSuggestions = z.infer<typeof reviewSuggestionsSchema>;
