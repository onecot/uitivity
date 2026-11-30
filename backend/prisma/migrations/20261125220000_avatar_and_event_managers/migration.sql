-- Avatar for the profile page (uploaded through Vercel Blob).
ALTER TABLE `users` ADD COLUMN `avatar_url` VARCHAR(500) NULL;

-- Extra people who may manage a single event besides its organising unit.
CREATE TABLE `event_managers` (
  `id` INT NOT NULL AUTO_INCREMENT,
  `event_id` INT NOT NULL,
  `user_id` INT NOT NULL,
  `created_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  INDEX `event_managers_user_id_idx`(`user_id`),
  UNIQUE INDEX `event_managers_event_id_user_id_key`(`event_id`, `user_id`),
  PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

ALTER TABLE `event_managers`
  ADD CONSTRAINT `event_managers_event_id_fkey` FOREIGN KEY (`event_id`) REFERENCES `events`(`id`) ON DELETE CASCADE ON UPDATE CASCADE,
  ADD CONSTRAINT `event_managers_user_id_fkey` FOREIGN KEY (`user_id`) REFERENCES `users`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;
