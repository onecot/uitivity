-- The product runs every event as a managed UITivity event: registrations,
-- QR tickets, check-in and points. The LISTED path (curated link-outs) is gone,
-- so its columns go with it.
ALTER TABLE `events`
  DROP COLUMN `listing_type`,
  DROP COLUMN `registration_url`,
  DROP COLUMN `source_channel`;
