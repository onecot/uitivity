-- AlterTable
ALTER TABLE `events` ADD COLUMN `visibility` ENUM('PUBLIC', 'CLUB_MEMBERS') NOT NULL DEFAULT 'PUBLIC';

-- CreateIndex
CREATE INDEX `events_visibility_status_start_time_idx` ON `events`(`visibility`, `status`, `start_time`);
