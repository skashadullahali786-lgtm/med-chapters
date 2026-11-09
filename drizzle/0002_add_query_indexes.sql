CREATE INDEX IF NOT EXISTS `attempts_owner_created_idx` ON `attempts` (`owner`,`created_at`);--> statement-breakpoint
CREATE INDEX IF NOT EXISTS `cards_owner_archived_idx` ON `cards` (`owner`,`archived`);--> statement-breakpoint
CREATE INDEX IF NOT EXISTS `corrections_owner_created_idx` ON `corrections` (`owner`,`created_at`);--> statement-breakpoint
CREATE INDEX IF NOT EXISTS `mistakes_owner_idx` ON `mistakes` (`owner`);--> statement-breakpoint
CREATE INDEX IF NOT EXISTS `progress_owner_idx` ON `progress` (`owner`);--> statement-breakpoint
CREATE INDEX IF NOT EXISTS `revisions_article_created_idx` ON `revisions` (`article_id`,`created_at`);--> statement-breakpoint
CREATE INDEX IF NOT EXISTS `sources_owner_idx` ON `sources` (`owner`);