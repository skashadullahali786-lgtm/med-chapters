import { sqliteTable, text, integer } from "drizzle-orm/sqlite-core";
export const articles = sqliteTable("articles", {
  id: text("id").primaryKey(),
  slug: text("slug").notNull().unique(),
  title: text("title").notNull(),
  subject: text("subject").notNull(),
  status: text("status").notNull().default("draft"),
  data: text("data").notNull(),
  version: integer("version").notNull().default(1),
  reviewer: text("reviewer"),
  reviewedAt: text("reviewed_at"),
  updatedAt: text("updated_at").notNull(),
});
export const revisions = sqliteTable("revisions", {
  id: text("id").primaryKey(),
  articleId: text("article_id").notNull(),
  data: text("data").notNull(),
  actor: text("actor").notNull(),
  createdAt: text("created_at").notNull(),
});
export const sources = sqliteTable("sources", {
  id: text("id").primaryKey(),
  owner: text("owner").notNull(),
  name: text("name").notNull(),
  subject: text("subject").notNull(),
  topic: text("topic").notNull(),
  mime: text("mime").notNull(),
  size: integer("size").notNull(),
  createdAt: text("created_at").notNull(),
});
export const progress = sqliteTable("progress", {
  id: text("id").primaryKey(),
  owner: text("owner").notNull(),
  slug: text("slug").notNull(),
  data: text("data").notNull(),
});
export const attempts = sqliteTable("attempts", {
  id: text("id").primaryKey(),
  owner: text("owner").notNull(),
  slug: text("slug").notNull(),
  questionKey: text("question_key").notNull(),
  questionIndex: integer("question_index").notNull(),
  selected: integer("selected").notNull(),
  correct: integer("correct").notNull(),
  snapshot: text("snapshot").notNull(),
  createdAt: text("created_at").notNull(),
});
export const mistakes = sqliteTable("mistakes", {
  id: text("id").primaryKey(),
  owner: text("owner").notNull(),
  slug: text("slug").notNull(),
  questionIndex: integer("question_index").notNull(),
  data: text("data").notNull(),
  createdAt: text("created_at").notNull(),
});
export const cards = sqliteTable("cards", {
  id: text("id").primaryKey(),
  owner: text("owner").notNull(),
  slug: text("slug").notNull().default(""),
  front: text("front").notNull(),
  back: text("back").notNull(),
  dueAt: text("due_at").notNull(),
  intervalDays: integer("interval_days").notNull().default(0),
  reviews: integer("reviews").notNull().default(0),
  lastReviewedAt: text("last_reviewed_at"),
  archived: integer("archived").notNull().default(0),
});
export const corrections = sqliteTable("corrections", {
  id: text("id").primaryKey(),
  owner: text("owner").notNull(),
  slug: text("slug").notNull(),
  message: text("message").notNull(),
  status: text("status").notNull().default("open"),
  createdAt: text("created_at").notNull(),
  resolvedAt: text("resolved_at"),
  resolution: text("resolution"),
});
export const media = sqliteTable("media", {
  id: text("id").primaryKey(),
  owner: text("owner").notNull(),
  name: text("name").notNull(),
  mime: text("mime").notNull(),
  size: integer("size").notNull(),
  createdAt: text("created_at").notNull(),
});
