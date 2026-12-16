CREATE TABLE `scan_runs` (
	`id` int AUTO_INCREMENT NOT NULL,
	`userOpenId` varchar(64),
	`tool` varchar(32) NOT NULL,
	`profile` varchar(32) NOT NULL,
	`target` varchar(253) NOT NULL,
	`status` enum('completed','failed','unavailable') NOT NULL,
	`durationMs` int NOT NULL DEFAULT 0,
	`hostsFound` int NOT NULL DEFAULT 0,
	`portsFound` int NOT NULL DEFAULT 0,
	`message` text NOT NULL,
	`outputPreview` text,
	`createdAt` timestamp NOT NULL DEFAULT (now()),
	CONSTRAINT `scan_runs_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
CREATE INDEX `scan_runs_created_at_idx` ON `scan_runs` (`createdAt`);