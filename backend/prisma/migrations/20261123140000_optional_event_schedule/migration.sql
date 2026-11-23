-- A public announcement may not state an end time, and a host may leave the
-- seat count open. Both columns become nullable; existing rows keep their value
-- (no data change), and the API treats NULL capacity as "no seat limit".
-- AlterTable
ALTER TABLE `events` MODIFY `end_time` DATETIME(3) NULL,
    MODIFY `capacity` INTEGER NULL;
