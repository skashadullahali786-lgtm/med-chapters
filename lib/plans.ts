/*
 * Reader tiers and Premium plans. Prices are display values for now; payments are not wired yet.
 * The server enforces every limit (lib/gating.ts); the browser only explains them.
 */

export type Tier = "visitor" | "free" | "premium" | "editor";

export const tierLimits: Record<Tier, { sections: number; mcqs: number; cases: number }> = {
  /** Not signed in: introduction plus the first two sections, no practice. */
  visitor: { sections: 2, mcqs: 0, cases: 0 },
  /** Free account: the full notes, two questions and one clinical case per chapter. */
  free: { sections: Infinity, mcqs: 2, cases: 1 },
  premium: { sections: Infinity, mcqs: Infinity, cases: Infinity },
  editor: { sections: Infinity, mcqs: Infinity, cases: Infinity },
};

export const premiumPlans = [
  { id: "monthly", label: "Monthly", price: 49, months: 1 },
  { id: "half-year", label: "6 months", price: 199, months: 6 },
  { id: "yearly", label: "Yearly", price: 299, months: 12, best: true },
] as const;

export const premiumFeatures = [
  "Every practice question with explanations",
  "All clinical cases",
  "Timed mock tests across every chapter (up to 50 questions)",
  "Download chapters for offline reading",
  "Quick-revision sheets and unlimited flashcards",
  "Early access to new chapters",
];

export const hasPremium = (tier: Tier) => tier === "premium" || tier === "editor";
