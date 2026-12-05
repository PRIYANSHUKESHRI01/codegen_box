-- =====================================================================================================================
-- AptRun: AWS DATABASE UPDATE — Vault AI Dual-Camera Proctoring & 30-Day Photo Storage
--
-- Brings an existing AWS MySQL/MariaDB database up to date WITHOUT downtime or replacing existing tables.
-- Equivalent to:
--     php artisan migrate --force   (2026_12_05_100000_create_vault_proctoring_tables)
--     php artisan db:seed --class=VaultProctoringSeeder --force
--
-- SAFE TO RUN TWICE: Uses CREATE TABLE IF NOT EXISTS, idempotent feature-flag upsert, and conditional
-- `migrations` ledger insert so a later `php artisan migrate` will not re-run it.
-- =====================================================================================================================

SET NAMES utf8mb4;
START TRANSACTION;

-- ---------------------------------------------------------------------------------------------------------------------
-- 1. QR-paired Back-Side Phone Camera Sessions
-- ---------------------------------------------------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS `vault_phone_pair_sessions` (
    `id` BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
    `user_id` BIGINT UNSIGNED NOT NULL,
    `interview_id` BIGINT UNSIGNED NOT NULL,
    `interview_session_id` BIGINT UNSIGNED NULL,
    `pair_token` VARCHAR(64) NOT NULL,
    `pair_code` VARCHAR(12) NOT NULL,
    `status` VARCHAR(20) NOT NULL DEFAULT 'pending',
    `camera_label` VARCHAR(180) NULL,
    `device_meta` JSON NULL,
    `connected_at` DATETIME NULL,
    `last_heartbeat_at` DATETIME NULL,
    `last_capture_at` DATETIME NULL,
    `scheduled_count` SMALLINT UNSIGNED NOT NULL DEFAULT 0,
    `suspicious_count` SMALLINT UNSIGNED NOT NULL DEFAULT 0,
    `expires_at` DATETIME NOT NULL,
    `created_at` TIMESTAMP NULL DEFAULT NULL,
    `updated_at` TIMESTAMP NULL DEFAULT NULL,
    PRIMARY KEY (`id`),
    UNIQUE KEY `vault_phone_pair_sessions_pair_token_unique` (`pair_token`),
    KEY `vault_phone_pair_sessions_pair_code_index` (`pair_code`),
    KEY `vault_phone_pair_sessions_last_heartbeat_at_index` (`last_heartbeat_at`),
    KEY `vault_phone_pair_sessions_expires_at_index` (`expires_at`),
    KEY `vpps_user_interview_status_idx` (`user_id`, `interview_id`, `status`),
    KEY `vpps_status_expires_idx` (`status`, `expires_at`),
    CONSTRAINT `vpps_user_id_fk` FOREIGN KEY (`user_id`) REFERENCES `users` (`id`) ON DELETE CASCADE,
    CONSTRAINT `vpps_interview_id_fk` FOREIGN KEY (`interview_id`) REFERENCES `interviews` (`id`) ON DELETE CASCADE,
    CONSTRAINT `vpps_interview_session_id_fk` FOREIGN KEY (`interview_session_id`) REFERENCES `interview_sessions` (`id`) ON DELETE SET NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ---------------------------------------------------------------------------------------------------------------------
-- 2. Compressed Front & Back Camera Proctoring Photos (Auto-purged after 30 days via expires_at)
-- ---------------------------------------------------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS `vault_proctoring_photos` (
    `id` BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
    `user_id` BIGINT UNSIGNED NOT NULL,
    `interview_id` BIGINT UNSIGNED NOT NULL,
    `interview_session_id` BIGINT UNSIGNED NULL,
    `integrity_session_id` BIGINT UNSIGNED NULL,
    `phone_pair_session_id` BIGINT UNSIGNED NULL,
    `camera_source` VARCHAR(20) NOT NULL,
    `capture_trigger` VARCHAR(20) NOT NULL,
    `suspicious_reason` VARCHAR(64) NULL,
    `slot_index` TINYINT UNSIGNED NULL,
    `mime_type` VARCHAR(32) NOT NULL DEFAULT 'image/jpeg',
    `width` SMALLINT UNSIGNED NOT NULL DEFAULT 0,
    `height` SMALLINT UNSIGNED NOT NULL DEFAULT 0,
    `size_bytes` INT UNSIGNED NOT NULL,
    `sha256` CHAR(64) NOT NULL,
    `image_data` MEDIUMBLOB NOT NULL,
    `meta` JSON NULL,
    `captured_at` DATETIME NOT NULL,
    `expires_at` DATETIME NOT NULL,
    `created_at` TIMESTAMP NULL DEFAULT NULL,
    `updated_at` TIMESTAMP NULL DEFAULT NULL,
    PRIMARY KEY (`id`),
    KEY `vault_proctoring_photos_captured_at_index` (`captured_at`),
    KEY `vault_proctoring_photos_expires_at_index` (`expires_at`),
    KEY `vpp_session_source_time_idx` (`interview_session_id`, `camera_source`, `captured_at`),
    KEY `vpp_user_time_idx` (`user_id`, `captured_at`),
    KEY `vpp_trigger_time_idx` (`capture_trigger`, `captured_at`),
    CONSTRAINT `vpp_user_id_fk` FOREIGN KEY (`user_id`) REFERENCES `users` (`id`) ON DELETE CASCADE,
    CONSTRAINT `vpp_interview_id_fk` FOREIGN KEY (`interview_id`) REFERENCES `interviews` (`id`) ON DELETE CASCADE,
    CONSTRAINT `vpp_interview_session_id_fk` FOREIGN KEY (`interview_session_id`) REFERENCES `interview_sessions` (`id`) ON DELETE CASCADE,
    CONSTRAINT `vpp_integrity_session_id_fk` FOREIGN KEY (`integrity_session_id`) REFERENCES `integrity_sessions` (`id`) ON DELETE SET NULL,
    CONSTRAINT `vpp_phone_pair_session_id_fk` FOREIGN KEY (`phone_pair_session_id`) REFERENCES `vault_phone_pair_sessions` (`id`) ON DELETE SET NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ---------------------------------------------------------------------------------------------------------------------
-- 3. Seed feature flag for Superadmin Infrastructure & Flags panel
-- ---------------------------------------------------------------------------------------------------------------------
INSERT INTO `feature_flags` (`key`, `name`, `description`, `category`, `enabled`, `created_at`, `updated_at`)
SELECT
    'vault-back-camera-proctoring',
    'Vault AI Dual-Camera Proctoring (QR Back Phone + 30d Photos)',
    'Requires QR-paired back-side phone camera during Vault AI qualification interviews and captures compressed front/back photos with 30-day auto-expiry.',
    'Anti-Cheat',
    1,
    NOW(),
    NOW()
FROM DUAL
WHERE NOT EXISTS (SELECT 1 FROM `feature_flags` WHERE `key` = 'vault-back-camera-proctoring');

-- ---------------------------------------------------------------------------------------------------------------------
-- 4. Record migration in Laravel `migrations` ledger
-- ---------------------------------------------------------------------------------------------------------------------
INSERT INTO `migrations` (`migration`, `batch`)
SELECT '2026_12_05_100000_create_vault_proctoring_tables', COALESCE((SELECT MAX(`batch`) FROM `migrations`), 0) + 1
FROM DUAL
WHERE NOT EXISTS (SELECT 1 FROM `migrations` WHERE `migration` = '2026_12_05_100000_create_vault_proctoring_tables');

COMMIT;
