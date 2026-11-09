/*
 * Planned chapters, in a sensible build order. The Prompt builder shows each one with its status
 * (not started / draft / published) and fills the prompt with one click. Edit freely.
 */
export type PlannedTopic = {
  subject: string;
  system: string;
  topic: string;
  /** Must match a label in lib/topic-blueprints.ts, or "Auto". */
  topicType: string;
};

const peds = (system: string, topic: string, topicType: string): PlannedTopic => ({
  subject: "Paediatrics",
  system,
  topic,
  topicType,
});

export const topicPlan: PlannedTopic[] = [
  peds("Growth and Development", "Developmental milestones", "Physiological function"),
  peds(
    "Growth and Development",
    "Short stature and growth charts",
    "Clinical approach / algorithm",
  ),
  peds("Nutrition", "Severe acute malnutrition", "Disease / condition"),
  peds("Nutrition", "Nutritional rickets", "Disease / condition"),
  peds("Nutrition", "Breastfeeding and complementary feeding", "Physiological function"),
  peds("Neonatology", "Neonatal resuscitation", "Clinical approach / algorithm"),
  peds("Neonatology", "Neonatal jaundice", "Clinical approach / algorithm"),
  peds("Neonatology", "Respiratory distress in the newborn", "Clinical syndrome"),
  peds("Immunization", "National Immunization Schedule", "Clinical approach / algorithm"),
  peds("Infectious Diseases", "Measles", "Disease / condition"),
  peds("Infectious Diseases", "Dengue in children", "Disease / condition"),
  peds("Gastroenterology", "Acute diarrhoea and dehydration", "Clinical approach / algorithm"),
  peds("Respiratory", "Pneumonia in children", "Clinical approach / algorithm"),
  peds("Respiratory", "Bronchiolitis", "Disease / condition"),
  peds("Nephrology", "Nephrotic syndrome in children", "Clinical syndrome"),
  peds("Nephrology", "Acute post-streptococcal glomerulonephritis", "Disease / condition"),
  peds(
    "Cardiology",
    "Congenital heart disease: cyanotic and acyanotic",
    "Clinical approach / algorithm",
  ),
  peds("Cardiology", "Acute rheumatic fever", "Disease / condition"),
  peds("Neurology", "Febrile seizures", "Disease / condition"),
  peds("Genetics", "Down syndrome", "Clinical syndrome"),
];

type Known = {
  subject: string;
  topic: string;
  title: string;
  status?: string;
  reviewedAt?: string;
};

const norm = (value: string) =>
  value
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, " ")
    .trim();

/** "published" when a reviewed chapter covers the topic, "draft" when one exists, else "todo". */
export function planStatus(plan: PlannedTopic, articles: Known[]) {
  const topic = norm(plan.topic);
  const match = articles.filter(
    (article) =>
      article.status !== "deleted" &&
      article.subject === plan.subject &&
      (norm(article.topic) === topic || norm(article.title).includes(topic)),
  );
  if (match.some((article) => article.reviewedAt || article.status === "published"))
    return "published" as const;
  return match.length ? ("draft" as const) : ("todo" as const);
}
