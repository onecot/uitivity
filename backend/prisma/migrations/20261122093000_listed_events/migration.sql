-- MANAGED events keep working exactly as before: the new columns default to
-- MANAGED and NULL. LISTED events live in the same table so the list, calendar
-- and detail screens can serve both without a second query path.
-- A post with several sessions reuses source_url, so the upsert key is the
-- pair (source_url, start_time); MySQL allows repeated NULLs in a unique index,
-- which keeps every MANAGED row out of the constraint.

-- AlterTable
ALTER TABLE `events` ADD COLUMN `listing_type` ENUM('MANAGED', 'LISTED') NOT NULL DEFAULT 'MANAGED',
    ADD COLUMN `partner_name` VARCHAR(120) NULL,
    ADD COLUMN `registration_url` VARCHAR(500) NULL,
    ADD COLUMN `source_channel` ENUM('OFFICIAL_SITE', 'STUDENT_FORUM', 'FACEBOOK_MANUAL') NULL,
    ADD COLUMN `source_checked_at` DATETIME(3) NULL,
    ADD COLUMN `source_url` VARCHAR(500) NULL;

-- CreateIndex
CREATE UNIQUE INDEX `events_source_url_start_time_key` ON `events`(`source_url`, `start_time`);
