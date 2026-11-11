import { sqliteTable, text, integer, index } from "drizzle-orm/sqlite-core";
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
export const revisions = sqliteTable(
  "revisions",
  {
    id: text("id").primaryKey(),
    articleId: text("article_id").notNull(),
    data: text("data").notNull(),
    actor: text("actor").notNull(),
    createdAt: text("created_at").notNull(),
  },
  (table) => [index("revisions_article_created_idx").on(table.articleId, table.createdAt)],
);
export const sources = sqliteTable(
  "sources",
  {
    id: text("id").primaryKey(),
    owner: text("owner").notNull(),
    name: text("name").notNull(),
    subject: text("subject").notNull(),
    topic: text("topic").notNull(),
    mime: text("mime").notNull(),
    size: integer("size").notNull(),
    createdAt: text("created_at").notNull(),
  },
  (table) => [index("sources_owner_idx").on(table.owner)],
);
export const progress = sqliteTable(
  "progress",
  {
    id: text("id").primaryKey(),
    owner: text("owner").notNull(),
    slug: text("slug").notNull(),
    data: text("data").notNull(),
  },
  (table) => [index("progress_owner_idx").on(table.owner)],
);
export const attempts = sqliteTable(
  "attempts",
  {
    id: text("id").primaryKey(),
    owner: text("owner").notNull(),
    slug: text("slug").notNull(),
    questionKey: text("question_key").notNull(),
    questionIndex: integer("question_index").notNull(),
    selected: integer("selected").notNull(),
    correct: integer("correct").notNull(),
    snapshot: text("snapshot").notNull(),
    createdAt: text("created_at").notNull(),
  },
  (table) => [index("attempts_owner_created_idx").on(table.owner, table.createdAt)],
);
export const mistakes = sqliteTable(
  "mistakes",
  {
    id: text("id").primaryKey(),
    owner: text("owner").notNull(),
    slug: text("slug").notNull(),
    questionIndex: integer("question_index").notNull(),
    data: text("data").notNull(),
    createdAt: text("created_at").notNull(),
  },
  (table) => [index("mistakes_owner_idx").on(table.owner)],
);
export const cards = sqliteTable(
  "cards",
  {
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
  },
  (table) => [index("cards_owner_archived_idx").on(table.owner, table.archived)],
);
export const corrections = sqliteTable(
  "corrections",
  {
    id: text("id").primaryKey(),
    owner: text("owner").notNull(),
    slug: text("slug").notNull(),
    message: text("message").notNull(),
    status: text("status").notNull().default("open"),
    createdAt: text("created_at").notNull(),
    resolvedAt: text("resolved_at"),
    resolution: text("resolution"),
  },
  (table) => [index("corrections_owner_created_idx").on(table.owner, table.createdAt)],
);
export const media = sqliteTable("media", {
  id: text("id").primaryKey(),
  owner: text("owner").notNull(),
  name: text("name").notNull(),
  mime: text("mime").notNull(),
  size: integer("size").notNull(),
  createdAt: text("created_at").notNull(),
});
/** Public reader accounts (separate from editors, who sign in through Cloudflare Access). */
export const readers = sqliteTable("readers", {
  id: text("id").primaryKey(),
  email: text("email").notNull().unique(),
  name: text("name").notNull().default(""),
  provider: text("provider").notNull(),
  plan: text("plan").notNull().default("free"),
  premiumUntil: text("premium_until"),
  createdAt: text("created_at").notNull(),
  lastSeenAt: text("last_seen_at").notNull(),
});
/**
 * Email-and-password sign-in for readers. A password only works after the reader proves the
 * email with a 6-digit code, so nobody can claim someone else's address (or their Google account).
 */
export const readerPasswords = sqliteTable("reader_passwords", {
  email: text("email").primaryKey(),
  hash: text("hash"),
  pendingHash: text("pending_hash"),
  pendingName: text("pending_name").notNull().default(""),
  codeHash: text("code_hash"),
  codeExpires: text("code_expires"),
  codeAttempts: integer("code_attempts").notNull().default(0),
  codesSent: integer("codes_sent").notNull().default(0),
  codeWindowStart: text("code_window_start"),
  lastCodeAt: text("last_code_at"),
  failedLogins: integer("failed_logins").notNull().default(0),
  lockedUntil: text("locked_until"),
  updatedAt: text("updated_at").notNull(),
});
/** Premium purchases (Razorpay orders). One row per order; `paid` once verified. */
export const payments = sqliteTable(
  "payments",
  {
    id: text("id").primaryKey(),
    readerId: text("reader_id").notNull(),
    plan: text("plan").notNull(),
    amount: integer("amount").notNull(),
    currency: text("currency").notNull().default("INR"),
    status: text("status").notNull().default("created"),
    paymentId: text("payment_id"),
    /** Coupon or referral code used ("ref:CODE" for a referral), if any. */
    coupon: text("coupon"),
    createdAt: text("created_at").notNull(),
    paidAt: text("paid_at"),
  },
  (table) => [index("payments_reader_idx").on(table.readerId)],
);

/** Per-reader settings: email reminders, trial use and their referral code. */
export const readerSettings = sqliteTable("reader_settings", {
  readerId: text("reader_id").primaryKey(),
  emailDaily: integer("email_daily").notNull().default(1),
  emailWeekly: integer("email_weekly").notNull().default(1),
  emailRenewal: integer("email_renewal").notNull().default(1),
  lastDailyAt: text("last_daily_at"),
  lastWeeklyAt: text("last_weekly_at"),
  renewalSentFor: text("renewal_sent_for"),
  trialUsedAt: text("trial_used_at"),
  referralCode: text("referral_code").unique(),
  updatedAt: text("updated_at").notNull(),
});

/** Discount codes made by the owner on the Members page. */
export const coupons = sqliteTable("coupons", {
  code: text("code").primaryKey(),
  percent: integer("percent").notNull(),
  maxUses: integer("max_uses"),
  uses: integer("uses").notNull().default(0),
  expiresAt: text("expires_at"),
  active: integer("active").notNull().default(1),
  note: text("note").notNull().default(""),
  createdAt: text("created_at").notNull(),
});

/** One row per reader per weekly grand test. */
export const grandResults = sqliteTable(
  "grand_results",
  {
    id: text("id").primaryKey(),
    week: text("week").notNull(),
    readerId: text("reader_id").notNull(),
    name: text("name").notNull().default(""),
    correct: integer("correct").notNull(),
    wrong: integer("wrong").notNull(),
    marks: integer("marks").notNull(),
    total: integer("total").notNull(),
    seconds: integer("seconds").notNull(),
    createdAt: text("created_at").notNull(),
  },
  (table) => [index("grand_results_week_idx").on(table.week, table.marks)],
);

/** Daily reading counts per chapter for the owner dashboard (no personal data). */
export const chapterReads = sqliteTable(
  "chapter_reads",
  {
    id: text("id").primaryKey(),
    slug: text("slug").notNull(),
    day: text("day").notNull(),
    views: integer("views").notNull().default(0),
    depthSum: integer("depth_sum").notNull().default(0),
    depthCount: integer("depth_count").notNull().default(0),
    finished: integer("finished").notNull().default(0),
  },
  (table) => [index("chapter_reads_day_idx").on(table.day)],
);
