-- Bảng còn thiếu + các field FE cần (docs/uitivity-spec.md §8, docs/api-contract.md §0).
-- Sinh bằng: npx prisma migrate diff --from-empty --to-schema prisma/schema.prisma --script
-- rồi cắt bỏ 3 bảng đã có (users, clubs, club_members) thành ALTER.

-- AlterTable: bổ sung field cho hồ sơ CLB + duyệt CLB (MUST #2)
ALTER TABLE `clubs` ADD COLUMN `description` TEXT NULL,
    ADD COLUMN `logo_url` VARCHAR(500) NULL,
    ADD COLUMN `status` ENUM('PENDING', 'APPROVED', 'REJECTED') NOT NULL DEFAULT 'PENDING';

-- AlterTable: OQ-05 position; sửa default status về PENDING (migration cũ để ACTIVE)
ALTER TABLE `club_members` ADD COLUMN `position` ENUM('MEMBER', 'OFFICER', 'OWNER') NOT NULL DEFAULT 'MEMBER',
    MODIFY `status` ENUM('PENDING', 'ACTIVE', 'LEFT') NOT NULL DEFAULT 'PENDING';

-- CreateIndex
CREATE INDEX `club_members_user_id_status_idx` ON `club_members`(`user_id`, `status`);

-- CreateTable
CREATE TABLE `departments` (
    `id` INTEGER NOT NULL AUTO_INCREMENT,
    `name` VARCHAR(191) NOT NULL,
    `created_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),

    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `student_profiles` (
    `user_id` INTEGER NOT NULL,
    `student_id` VARCHAR(20) NOT NULL,
    `class_name` VARCHAR(50) NULL,
    `department_id` INTEGER NULL,

    UNIQUE INDEX `student_profiles_student_id_key`(`student_id`),
    PRIMARY KEY (`user_id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `department_staff` (
    `user_id` INTEGER NOT NULL,
    `department_id` INTEGER NOT NULL,

    PRIMARY KEY (`user_id`, `department_id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `organizers` (
    `id` INTEGER NOT NULL AUTO_INCREMENT,
    `type` ENUM('USER', 'CLUB', 'DEPARTMENT') NOT NULL,
    `user_id` INTEGER NULL,
    `club_id` INTEGER NULL,
    `department_id` INTEGER NULL,
    `created_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),

    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `events` (
    `id` INTEGER NOT NULL AUTO_INCREMENT,
    `name` VARCHAR(191) NOT NULL,
    `description` TEXT NULL,
    `cover_url` VARCHAR(500) NULL,
    `organizer_id` INTEGER NOT NULL,
    `status` ENUM('DRAFT', 'PUBLISHED', 'ONGOING', 'ENDED', 'CANCELLED') NOT NULL DEFAULT 'DRAFT',
    `speaker` VARCHAR(191) NULL,
    `start_time` DATETIME(3) NOT NULL,
    `end_time` DATETIME(3) NOT NULL,
    `location` VARCHAR(191) NOT NULL,
    `training_points` INTEGER NOT NULL DEFAULT 0,
    `capacity` INTEGER NOT NULL,
    `registration_deadline` DATETIME(3) NOT NULL,
    `created_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),

    INDEX `events_start_time_idx`(`start_time`),
    INDEX `events_organizer_id_status_idx`(`organizer_id`, `status`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `registrations` (
    `id` INTEGER NOT NULL AUTO_INCREMENT,
    `user_id` INTEGER NOT NULL,
    `event_id` INTEGER NOT NULL,
    `status` ENUM('REGISTERED', 'WAITLISTED', 'CANCELLED') NOT NULL DEFAULT 'REGISTERED',
    `qr_token` VARCHAR(255) NULL,
    `checked_in_at` DATETIME(3) NULL,
    `checked_in_by` INTEGER NULL,
    `created_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),

    UNIQUE INDEX `registrations_qr_token_key`(`qr_token`),
    INDEX `registrations_event_id_status_idx`(`event_id`, `status`),
    UNIQUE INDEX `registrations_user_id_event_id_key`(`user_id`, `event_id`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `training_point_logs` (
    `id` INTEGER NOT NULL AUTO_INCREMENT,
    `student_id` VARCHAR(20) NOT NULL,
    `event_id` INTEGER NOT NULL,
    `points` INTEGER NOT NULL,
    `semester` VARCHAR(10) NOT NULL,
    `created_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),

    INDEX `training_point_logs_semester_idx`(`semester`),
    UNIQUE INDEX `training_point_logs_student_id_event_id_key`(`student_id`, `event_id`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- AddForeignKey
ALTER TABLE `student_profiles` ADD CONSTRAINT `student_profiles_user_id_fkey` FOREIGN KEY (`user_id`) REFERENCES `users`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `student_profiles` ADD CONSTRAINT `student_profiles_department_id_fkey` FOREIGN KEY (`department_id`) REFERENCES `departments`(`id`) ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `department_staff` ADD CONSTRAINT `department_staff_user_id_fkey` FOREIGN KEY (`user_id`) REFERENCES `users`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `department_staff` ADD CONSTRAINT `department_staff_department_id_fkey` FOREIGN KEY (`department_id`) REFERENCES `departments`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `organizers` ADD CONSTRAINT `organizers_user_id_fkey` FOREIGN KEY (`user_id`) REFERENCES `users`(`id`) ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `organizers` ADD CONSTRAINT `organizers_club_id_fkey` FOREIGN KEY (`club_id`) REFERENCES `clubs`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `organizers` ADD CONSTRAINT `organizers_department_id_fkey` FOREIGN KEY (`department_id`) REFERENCES `departments`(`id`) ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `events` ADD CONSTRAINT `events_organizer_id_fkey` FOREIGN KEY (`organizer_id`) REFERENCES `organizers`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `registrations` ADD CONSTRAINT `registrations_user_id_fkey` FOREIGN KEY (`user_id`) REFERENCES `users`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `registrations` ADD CONSTRAINT `registrations_event_id_fkey` FOREIGN KEY (`event_id`) REFERENCES `events`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `registrations` ADD CONSTRAINT `registrations_checked_in_by_fkey` FOREIGN KEY (`checked_in_by`) REFERENCES `users`(`id`) ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `training_point_logs` ADD CONSTRAINT `training_point_logs_student_id_fkey` FOREIGN KEY (`student_id`) REFERENCES `student_profiles`(`student_id`) ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `training_point_logs` ADD CONSTRAINT `training_point_logs_event_id_fkey` FOREIGN KEY (`event_id`) REFERENCES `events`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;
