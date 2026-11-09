CREATE TABLE IF NOT EXISTS `readers` (
	`id` text PRIMARY KEY NOT NULL,
	`email` text NOT NULL,
	`name` text DEFAULT '' NOT NULL,
	`provider` text NOT NULL,
	`plan` text DEFAULT 'free' NOT NULL,
	`premium_until` text,
	`created_at` text NOT NULL,
	`last_seen_at` text NOT NULL
);
--> statement-breakpoint
CREATE UNIQUE INDEX IF NOT EXISTS `readers_email_unique` ON `readers` (`email`);