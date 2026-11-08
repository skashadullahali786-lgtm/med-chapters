CREATE INDEX `attempts_owner_created_idx` ON `attempts` (`owner`,`created_at`);--> statement-breakpoint
CREATE INDEX `cards_owner_archived_idx` ON `cards` (`owner`,`archived`);--> statement-breakpoint
CREATE INDEX `corrections_owner_created_idx` ON `corrections` (`owner`,`created_at`);--> statement-breakpoint
CREATE INDEX `mistakes_owner_idx` ON `mistakes` (`owner`);--> statement-breakpoint
CREATE INDEX `progress_owner_idx` ON `progress` (`owner`);--> statement-breakpoint
CREATE INDEX `revisions_article_created_idx` ON `revisions` (`article_id`,`created_at`);--> statement-breakpoint
CREATE INDEX `sources_owner_idx` ON `sources` (`owner`);