CREATE TABLE IF NOT EXISTS `reader_passwords` (
	`email` text PRIMARY KEY NOT NULL,
	`hash` text,
	`pending_hash` text,
	`pending_name` text DEFAULT '' NOT NULL,
	`code_hash` text,
	`code_expires` text,
	`code_attempts` integer DEFAULT 0 NOT NULL,
	`codes_sent` integer DEFAULT 0 NOT NULL,
	`code_window_start` text,
	`last_code_at` text,
	`failed_logins` integer DEFAULT 0 NOT NULL,
	`locked_until` text,
	`updated_at` text NOT NULL
);
