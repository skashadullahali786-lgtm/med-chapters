import type { Rating } from "./learning";
import type { Article } from "./content";

export type StudyProgress = {
  slug: string;
  bookmarked?: boolean;
  completed?: boolean;
  score?: number | null;
  dueAt?: string;
  intervalDays?: number;
  lastReviewedAt?: string;
};
export type StudyUpdate = Partial<StudyProgress> & { rating?: Rating };
export type ProgressMap = Record<string, StudyProgress>;
export type SourceFile = {
  id: string;
  name: string;
  subject: string;
  topic: string;
  size: number;
};
export type Revision = { id: string; createdAt: string; data: string };

export async function request<T>(url: string, options?: RequestInit): Promise<T> {
  const response = await fetch(url, options);
  if (!response.ok) {
    const text = await response.text();
    let message = text || `Request failed (${response.status})`;
    try {
      message = JSON.parse(text).error || message;
    } catch {
      /* Plain-text API response. */
    }
    throw new Error(message);
  }
  return response.json() as Promise<T>;
}

export function post<T>(url: string, data: unknown): Promise<T> {
  return request<T>(url, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(data),
  });
}

export function message(error: unknown): string {
  return error instanceof Error ? error.message : "Request failed. Try again.";
}

export function statusLabel(article: Article): string {
  return (
    { sample: "Sample · unreviewed", draft: "Draft", review: "In review", published: "Reviewed" }[
      article.status || "draft"
    ] || "Draft"
  );
}
