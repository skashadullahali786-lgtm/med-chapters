export type Rating = "again" | "hard" | "good" | "easy";
export function schedule(rating: Rating, previousDays = 0, now = new Date()) {
  const days = Math.min(
    365,
    rating === "again"
      ? 0
      : rating === "hard"
        ? Math.max(1, Math.round(previousDays * 1.2))
        : rating === "easy"
          ? Math.max(4, Math.round(previousDays * 2.5))
          : previousDays < 1
            ? 1
            : previousDays < 3
              ? 3
              : Math.round(previousDays * 2),
  );
  return {
    intervalDays: days,
    dueAt: new Date(
      now.getTime() + (rating === "again" ? 10 * 60 * 1000 : days * 86400000),
    ).toISOString(),
    lastReviewedAt: now.toISOString(),
  };
}
export function isDue(dueAt?: string | null, now = new Date()) {
  return !!dueAt && new Date(dueAt).getTime() <= now.getTime();
}
