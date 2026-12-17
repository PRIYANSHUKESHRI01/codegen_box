-- =====================================================================================================================
-- AptRun: AWS MySQL / RDS UPDATE (2026-12-17)
-- Covers Gemini API retry cap, Gemini token/cost tracking, and College TPO Live Tracker (Read-Only) staff preset.
--
-- Equivalent to running:
--   php artisan migrate --force
--   php artisan db:seed --class=StaffRoleTemplateSeeder --force
--
-- Safe to re-run (fully idempotent; uses IF NOT EXISTS, INFORMATION_SCHEMA guards, and upsert logic).
-- Does not modify existing users, colleges, Gemini API keys, or historical data.
-- =====================================================================================================================

SET NAMES utf8mb4;
SET FOREIGN_KEY_CHECKS = 1;

-- ---------------------------------------------------------------------------------------------------------------------
-- 1. interview_sessions.scoring_attempts (2026_12_17_100000_add_scoring_attempts_to_interview_sessions_table)
-- ---------------------------------------------------------------------------------------------------------------------
SET @has_scoring_attempts := (
    SELECT COUNT(*)
    FROM INFORMATION_SCHEMA.COLUMNS
    WHERE TABLE_SCHEMA = DATABASE()
      AND TABLE_NAME = 'interview_sessions'
      AND COLUMN_NAME = 'scoring_attempts'
);
SET @has_interview_sessions := (
    SELECT COUNT(*)
    FROM INFORMATION_SCHEMA.TABLES
    WHERE TABLE_SCHEMA = DATABASE()
      AND TABLE_NAME = 'interview_sessions'
);
SET @sql_scoring_attempts := IF(
    @has_interview_sessions > 0 AND @has_scoring_attempts = 0,
    'ALTER TABLE `interview_sessions` ADD COLUMN `scoring_attempts` TINYINT UNSIGNED NOT NULL DEFAULT 0 AFTER `scoring_failed_at`',
    'SELECT "interview_sessions.scoring_attempts skipped/already exists"'
);
PREPARE stmt_sa FROM @sql_scoring_attempts;
EXECUTE stmt_sa;
DEALLOCATE PREPARE stmt_sa;

-- ---------------------------------------------------------------------------------------------------------------------
-- 2. gemini_api_keys cost/token columns (2026_12_17_100100_add_cost_tracking_to_gemini_keys_and_logs)
-- ---------------------------------------------------------------------------------------------------------------------
SET @has_gak := (
    SELECT COUNT(*)
    FROM INFORMATION_SCHEMA.TABLES
    WHERE TABLE_SCHEMA = DATABASE()
      AND TABLE_NAME = 'gemini_api_keys'
);

SET @has_gak_in := (
    SELECT COUNT(*)
    FROM INFORMATION_SCHEMA.COLUMNS
    WHERE TABLE_SCHEMA = DATABASE()
      AND TABLE_NAME = 'gemini_api_keys'
      AND COLUMN_NAME = 'input_tokens'
);
SET @sql_gak_in := IF(
    @has_gak > 0 AND @has_gak_in = 0,
    'ALTER TABLE `gemini_api_keys` ADD COLUMN `input_tokens` BIGINT UNSIGNED NOT NULL DEFAULT 0 AFTER `failed_requests`',
    'SELECT "gemini_api_keys.input_tokens skipped/already exists"'
);
PREPARE stmt_gi FROM @sql_gak_in;
EXECUTE stmt_gi;
DEALLOCATE PREPARE stmt_gi;

SET @has_gak_out := (
    SELECT COUNT(*)
    FROM INFORMATION_SCHEMA.COLUMNS
    WHERE TABLE_SCHEMA = DATABASE()
      AND TABLE_NAME = 'gemini_api_keys'
      AND COLUMN_NAME = 'output_tokens'
);
SET @sql_gak_out := IF(
    @has_gak > 0 AND @has_gak_out = 0,
    'ALTER TABLE `gemini_api_keys` ADD COLUMN `output_tokens` BIGINT UNSIGNED NOT NULL DEFAULT 0 AFTER `input_tokens`',
    'SELECT "gemini_api_keys.output_tokens skipped/already exists"'
);
PREPARE stmt_go FROM @sql_gak_out;
EXECUTE stmt_go;
DEALLOCATE PREPARE stmt_go;

SET @has_gak_cost := (
    SELECT COUNT(*)
    FROM INFORMATION_SCHEMA.COLUMNS
    WHERE TABLE_SCHEMA = DATABASE()
      AND TABLE_NAME = 'gemini_api_keys'
      AND COLUMN_NAME = 'estimated_cost_usd'
);
SET @sql_gak_cost := IF(
    @has_gak > 0 AND @has_gak_cost = 0,
    'ALTER TABLE `gemini_api_keys` ADD COLUMN `estimated_cost_usd` DECIMAL(12,6) NOT NULL DEFAULT 0.000000 AFTER `output_tokens`',
    'SELECT "gemini_api_keys.estimated_cost_usd skipped/already exists"'
);
PREPARE stmt_gc FROM @sql_gak_cost;
EXECUTE stmt_gc;
DEALLOCATE PREPARE stmt_gc;

-- ---------------------------------------------------------------------------------------------------------------------
-- 3. gemini_usage_logs table (2026_12_17_100100_add_cost_tracking_to_gemini_keys_and_logs)
-- ---------------------------------------------------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS `gemini_usage_logs` (
    `id` BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
    `gemini_api_key_id` BIGINT UNSIGNED NULL DEFAULT NULL,
    `model` VARCHAR(80) NOT NULL DEFAULT 'gemini-2.5-flash',
    `feature` VARCHAR(60) NOT NULL DEFAULT 'general',
    `status_code` SMALLINT UNSIGNED NOT NULL DEFAULT 200,
    `success` TINYINT(1) NOT NULL DEFAULT 1,
    `input_tokens` INT UNSIGNED NOT NULL DEFAULT 0,
    `audio_input_tokens` INT UNSIGNED NOT NULL DEFAULT 0,
    `output_tokens` INT UNSIGNED NOT NULL DEFAULT 0,
    `audio_output_tokens` INT UNSIGNED NOT NULL DEFAULT 0,
    `thinking_tokens` INT UNSIGNED NOT NULL DEFAULT 0,
    `cost_usd` DECIMAL(12,6) NOT NULL DEFAULT 0.000000,
    `created_at` TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    PRIMARY KEY (`id`),
    KEY `gemini_usage_logs_created_at_index` (`created_at`),
    KEY `gemini_usage_logs_gemini_api_key_id_created_at_index` (`gemini_api_key_id`, `created_at`),
    KEY `gemini_usage_logs_feature_created_at_index` (`feature`, `created_at`),
    KEY `gemini_usage_logs_model_created_at_index` (`model`, `created_at`),
    CONSTRAINT `gemini_usage_logs_gemini_api_key_id_foreign` FOREIGN KEY (`gemini_api_key_id`) REFERENCES `gemini_api_keys` (`id`) ON DELETE SET NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ---------------------------------------------------------------------------------------------------------------------
-- 4. staff_role_templates seed & sync (2026_12_17_100200 + StaffRoleTemplateSeeder)
-- ---------------------------------------------------------------------------------------------------------------------
INSERT INTO `staff_role_templates` (`slug`, `name`, `description`, `role`, `is_read_only`, `permissions`, `sort_order`, `is_active`, `created_at`, `updated_at`)
VALUES (
    'tpo_activity_tracker',
    'College TPO Live Tracker (Read-Only)',
    'Strictly read-only live monitoring of partner colleges, TPO logins, password activation, live online TPO screens, and TPO sign-in history.',
    'admin_internal',
    1,
    JSON_ARRAY('sa_tpo_activity'),
    2,
    1,
    NOW(),
    NOW()
)
ON DUPLICATE KEY UPDATE
    `name` = VALUES(`name`),
    `description` = VALUES(`description`),
    `role` = VALUES(`role`),
    `is_read_only` = VALUES(`is_read_only`),
    `permissions` = VALUES(`permissions`),
    `sort_order` = VALUES(`sort_order`),
    `is_active` = VALUES(`is_active`),
    `updated_at` = NOW();

-- Ensure senior_staff & superadmin_observer also carry `sa_tpo_activity`
UPDATE `staff_role_templates`
SET `permissions` = JSON_ARRAY_APPEND(`permissions`, '$', 'sa_tpo_activity'),
    `updated_at` = NOW()
WHERE `slug` IN ('senior_staff', 'superadmin_observer')
  AND `permissions` IS NOT NULL
  AND JSON_VALID(`permissions`)
  AND NOT JSON_CONTAINS(`permissions`, '"sa_tpo_activity"');

-- ---------------------------------------------------------------------------------------------------------------------
-- 5. Record migrations so a later `php artisan migrate --force` does not re-run them
-- ---------------------------------------------------------------------------------------------------------------------
INSERT INTO `migrations` (`migration`, `batch`)
SELECT m.name, (SELECT COALESCE(MAX(b.batch), 0) + 1 FROM (SELECT batch FROM `migrations`) b)
FROM (
    SELECT '2026_12_17_100000_add_scoring_attempts_to_interview_sessions_table' AS name
    UNION ALL SELECT '2026_12_17_100100_add_cost_tracking_to_gemini_keys_and_logs'
    UNION ALL SELECT '2026_12_17_100200_add_tpo_activity_tracker_staff_template'
) m
WHERE NOT EXISTS (
    SELECT 1 FROM `migrations` x WHERE x.`migration` = m.name
);

-- ---------------------------------------------------------------------------------------------------------------------
-- 6. Verification summary
-- ---------------------------------------------------------------------------------------------------------------------
SELECT
    (SELECT COUNT(*) FROM INFORMATION_SCHEMA.COLUMNS WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = 'interview_sessions' AND COLUMN_NAME = 'scoring_attempts') AS has_scoring_attempts,
    (SELECT COUNT(*) FROM INFORMATION_SCHEMA.COLUMNS WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = 'gemini_api_keys' AND COLUMN_NAME IN ('input_tokens', 'output_tokens', 'estimated_cost_usd')) AS gemini_key_cost_cols_expect_3,
    (SELECT COUNT(*) FROM INFORMATION_SCHEMA.TABLES WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = 'gemini_usage_logs') AS has_gemini_usage_logs_table,
    (SELECT COUNT(*) FROM `staff_role_templates` WHERE `slug` = 'tpo_activity_tracker' AND `is_active` = 1) AS has_tpo_tracker_template,
    (SELECT COUNT(*) FROM `migrations` WHERE `migration` IN (
        '2026_12_17_100000_add_scoring_attempts_to_interview_sessions_table',
        '2026_12_17_100100_add_cost_tracking_to_gemini_keys_and_logs',
        '2026_12_17_100200_add_tpo_activity_tracker_staff_template'
    )) AS migrations_recorded_expect_3;
