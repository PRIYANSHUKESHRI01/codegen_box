-- =====================================================================================================================
-- AptRun: AWS MySQL / RDS UPDATE (2026-12-17)
-- Adds `is_public`, `created_by_user_id`, and `created_by_college_id` ownership/scoping columns to `problems`
-- so Superadmin/Staff can author Contest SQL & Coding problems and College TPOs can author college-private
-- Mock Contest SQL & Coding problems without leaking across colleges or Practice Arena.
--
-- Equivalent to running:
--   php artisan migrate --force
--
-- Safe to re-run (fully idempotent, no stored procedures needed).
-- =====================================================================================================================

SET NAMES utf8mb4;
SET FOREIGN_KEY_CHECKS = 1;

SET @has_is_public := (SELECT COUNT(*) FROM INFORMATION_SCHEMA.COLUMNS WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = 'problems' AND COLUMN_NAME = 'is_public');
SET @sql_is_public := IF(@has_is_public = 0, 'ALTER TABLE `problems` ADD COLUMN `is_public` TINYINT(1) NOT NULL DEFAULT 1 AFTER `problem_type`', 'SELECT \'problems.is_public already exists\'');
PREPARE stmt_is_public FROM @sql_is_public; EXECUTE stmt_is_public; DEALLOCATE PREPARE stmt_is_public;

SET @has_created_by_user_id := (SELECT COUNT(*) FROM INFORMATION_SCHEMA.COLUMNS WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = 'problems' AND COLUMN_NAME = 'created_by_user_id');
SET @sql_created_by_user_id := IF(@has_created_by_user_id = 0, 'ALTER TABLE `problems` ADD COLUMN `created_by_user_id` BIGINT UNSIGNED NULL DEFAULT NULL AFTER `is_public`, ADD CONSTRAINT `problems_created_by_user_id_foreign` FOREIGN KEY (`created_by_user_id`) REFERENCES `users` (`id`) ON DELETE SET NULL', 'SELECT \'problems.created_by_user_id already exists\'');
PREPARE stmt_created_by_user_id FROM @sql_created_by_user_id; EXECUTE stmt_created_by_user_id; DEALLOCATE PREPARE stmt_created_by_user_id;

SET @has_created_by_college_id := (SELECT COUNT(*) FROM INFORMATION_SCHEMA.COLUMNS WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = 'problems' AND COLUMN_NAME = 'created_by_college_id');
SET @sql_created_by_college_id := IF(@has_created_by_college_id = 0, 'ALTER TABLE `problems` ADD COLUMN `created_by_college_id` BIGINT UNSIGNED NULL DEFAULT NULL AFTER `created_by_user_id`, ADD CONSTRAINT `problems_created_by_college_id_foreign` FOREIGN KEY (`created_by_college_id`) REFERENCES `colleges` (`id`) ON DELETE SET NULL', 'SELECT \'problems.created_by_college_id already exists\'');
PREPARE stmt_created_by_college_id FROM @sql_created_by_college_id; EXECUTE stmt_created_by_college_id; DEALLOCATE PREPARE stmt_created_by_college_id;

SET @has_vis_idx := (SELECT COUNT(*) FROM INFORMATION_SCHEMA.STATISTICS WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = 'problems' AND INDEX_NAME = 'problems_visibility_scope_idx');
SET @sql_vis_idx := IF(@has_vis_idx = 0, 'ALTER TABLE `problems` ADD INDEX `problems_visibility_scope_idx` (`is_public`, `created_by_college_id`, `problem_type`)', 'SELECT \'problems_visibility_scope_idx already exists\'');
PREPARE stmt_vis_idx FROM @sql_vis_idx; EXECUTE stmt_vis_idx; DEALLOCATE PREPARE stmt_vis_idx;
