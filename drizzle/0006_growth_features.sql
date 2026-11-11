CREATE TABLE IF NOT EXISTS `chapter_reads` (
	`id` text PRIMARY KEY NOT NULL,
	`slug` text NOT NULL,
	`day` text NOT NULL,
	`views` integer DEFAULT 0 NOT NULL,
	`depth_sum` integer DEFAULT 0 NOT NULL,
	`depth_count` integer DEFAULT 0 NOT NULL,
	`finished` integer DEFAULT 0 NOT NULL
);
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS `chapter_reads_day_idx` ON `chapter_reads` (`day`);--> statement-breakpoint
CREATE TABLE IF NOT EXISTS `coupons` (
	`code` text PRIMARY KEY NOT NULL,
	`percent` integer NOT NULL,
	`max_uses` integer,
	`uses` integer DEFAULT 0 NOT NULL,
	`expires_at` text,
	`active` integer DEFAULT 1 NOT NULL,
	`note` text DEFAULT '' NOT NULL,
	`created_at` text NOT NULL
);
--> statement-breakpoint
CREATE TABLE IF NOT EXISTS `grand_results` (
	`id` text PRIMARY KEY NOT NULL,
	`week` text NOT NULL,
	`reader_id` text NOT NULL,
	`name` text DEFAULT '' NOT NULL,
	`correct` integer NOT NULL,
	`wrong` integer NOT NULL,
	`marks` integer NOT NULL,
	`total` integer NOT NULL,
	`seconds` integer NOT NULL,
	`created_at` text NOT NULL
);
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS `grand_results_week_idx` ON `grand_results` (`week`,`marks`);--> statement-breakpoint
CREATE TABLE IF NOT EXISTS `reader_settings` (
	`reader_id` text PRIMARY KEY NOT NULL,
	`email_daily` integer DEFAULT 1 NOT NULL,
	`email_weekly` integer DEFAULT 1 NOT NULL,
	`email_renewal` integer DEFAULT 1 NOT NULL,
	`last_daily_at` text,
	`last_weekly_at` text,
	`renewal_sent_for` text,
	`trial_used_at` text,
	`referral_code` text,
	`updated_at` text NOT NULL
);
--> statement-breakpoint
CREATE UNIQUE INDEX IF NOT EXISTS `reader_settings_referral_code_unique` ON `reader_settings` (`referral_code`);--> statement-breakpoint
ALTER TABLE `payments` ADD `coupon` text;