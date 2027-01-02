-- =====================================================================================================================
-- AptRun: AWS MySQL / RDS PRODUCTION UPDATE (2026-12-30)
-- Feature: Contest & Mock Contest Question Upload Studio (SuperAdmin & TPO)
--
-- What this does (100% idempotent, zero stored procedures, safe to re-run):
--   1. Creates `question_upload_batches` table for tracking permanent template uploads.
--   2. Adds `source_origin`, `upload_batch_id`, `created_by_college_id` to `soft_skill_questions`.
--   3. Adds `source_origin`, `upload_batch_id` to `problems`.
--   4. Adds `question_source`, `upload_batch_id` to `contests`.
--   5. Backfills provenance defaults cleanly on existing rows (never overwrites custom/existing data).
--   6. Records migration `2026_12_30_100000_create_question_upload_batches_and_provenance` in `migrations`.
--
-- Equivalent to running on AWS server:
--   php artisan migrate --force
--   php artisan db:seed --class=QuestionUploadCatalogSeeder --force
-- =====================================================================================================================

SET NAMES utf8mb4;
SET FOREIGN_KEY_CHECKS = 1;

-- 1. Create question_upload_batches
CREATE TABLE IF NOT EXISTS `question_upload_batches` (
  `id` BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  `uuid` CHAR(36) NOT NULL,
  `title` VARCHAR(255) NOT NULL,
  `contest_format` VARCHAR(32) NOT NULL,
  `track` VARCHAR(32) NOT NULL,
  `original_filename` VARCHAR(255) NOT NULL,
  `file_format` VARCHAR(16) NOT NULL DEFAULT 'xlsx',
  `total_rows` INT UNSIGNED NOT NULL DEFAULT 0,
  `saved_count` INT UNSIGNED NOT NULL DEFAULT 0,
  `duplicate_count` INT UNSIGNED NOT NULL DEFAULT 0,
  `error_count` INT UNSIGNED NOT NULL DEFAULT 0,
  `question_ids` JSON NULL,
  `uploaded_by` BIGINT UNSIGNED NULL,
  `college_id` BIGINT UNSIGNED NULL,
  `uploader_role` VARCHAR(32) NULL,
  `created_at` TIMESTAMP NULL DEFAULT NULL,
  `updated_at` TIMESTAMP NULL DEFAULT NULL,
  PRIMARY KEY (`id`),
  UNIQUE KEY `question_upload_batches_uuid_unique` (`uuid`),
  KEY `qub_college_format_created_idx` (`college_id`, `contest_format`, `created_at`),
  KEY `qub_uploader_created_idx` (`uploaded_by`, `created_at`),
  CONSTRAINT `question_upload_batches_uploaded_by_foreign` FOREIGN KEY (`uploaded_by`) REFERENCES `users` (`id`) ON DELETE SET NULL,
  CONSTRAINT `question_upload_batches_college_id_foreign` FOREIGN KEY (`college_id`) REFERENCES `colleges` (`id`) ON DELETE SET NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 2. soft_skill_questions provenance columns
SET @has_ssq_src := (SELECT COUNT(*) FROM INFORMATION_SCHEMA.COLUMNS WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = 'soft_skill_questions' AND COLUMN_NAME = 'source_origin');
SET @sql_ssq_src := IF(@has_ssq_src = 0, 'ALTER TABLE `soft_skill_questions` ADD COLUMN `source_origin` VARCHAR(32) NOT NULL DEFAULT ''bank'' AFTER `is_active`', 'SELECT ''soft_skill_questions.source_origin already exists''');
PREPARE st FROM @sql_ssq_src; EXECUTE st; DEALLOCATE PREPARE st;

SET @has_ssq_batch := (SELECT COUNT(*) FROM INFORMATION_SCHEMA.COLUMNS WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = 'soft_skill_questions' AND COLUMN_NAME = 'upload_batch_id');
SET @sql_ssq_batch := IF(@has_ssq_batch = 0, 'ALTER TABLE `soft_skill_questions` ADD COLUMN `upload_batch_id` BIGINT UNSIGNED NULL DEFAULT NULL AFTER `source_origin`, ADD CONSTRAINT `soft_skill_questions_upload_batch_id_foreign` FOREIGN KEY (`upload_batch_id`) REFERENCES `question_upload_batches` (`id`) ON DELETE SET NULL', 'SELECT ''soft_skill_questions.upload_batch_id already exists''');
PREPARE st FROM @sql_ssq_batch; EXECUTE st; DEALLOCATE PREPARE st;

SET @has_ssq_col := (SELECT COUNT(*) FROM INFORMATION_SCHEMA.COLUMNS WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = 'soft_skill_questions' AND COLUMN_NAME = 'created_by_college_id');
SET @sql_ssq_col := IF(@has_ssq_col = 0, 'ALTER TABLE `soft_skill_questions` ADD COLUMN `created_by_college_id` BIGINT UNSIGNED NULL DEFAULT NULL AFTER `created_by`, ADD CONSTRAINT `soft_skill_questions_created_by_college_id_foreign` FOREIGN KEY (`created_by_college_id`) REFERENCES `colleges` (`id`) ON DELETE SET NULL', 'SELECT ''soft_skill_questions.created_by_college_id already exists''');
PREPARE st FROM @sql_ssq_col; EXECUTE st; DEALLOCATE PREPARE st;

-- 3. problems provenance columns
SET @has_prob_src := (SELECT COUNT(*) FROM INFORMATION_SCHEMA.COLUMNS WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = 'problems' AND COLUMN_NAME = 'source_origin');
SET @sql_prob_src := IF(@has_prob_src = 0, 'ALTER TABLE `problems` ADD COLUMN `source_origin` VARCHAR(32) NOT NULL DEFAULT ''bank'' AFTER `is_public`', 'SELECT ''problems.source_origin already exists''');
PREPARE st FROM @sql_prob_src; EXECUTE st; DEALLOCATE PREPARE st;

SET @has_prob_batch := (SELECT COUNT(*) FROM INFORMATION_SCHEMA.COLUMNS WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = 'problems' AND COLUMN_NAME = 'upload_batch_id');
SET @sql_prob_batch := IF(@has_prob_batch = 0, 'ALTER TABLE `problems` ADD COLUMN `upload_batch_id` BIGINT UNSIGNED NULL DEFAULT NULL AFTER `source_origin`, ADD CONSTRAINT `problems_upload_batch_id_foreign` FOREIGN KEY (`upload_batch_id`) REFERENCES `question_upload_batches` (`id`) ON DELETE SET NULL', 'SELECT ''problems.upload_batch_id already exists''');
PREPARE st FROM @sql_prob_batch; EXECUTE st; DEALLOCATE PREPARE st;

-- 4. contests source columns
SET @has_cnt_src := (SELECT COUNT(*) FROM INFORMATION_SCHEMA.COLUMNS WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = 'contests' AND COLUMN_NAME = 'question_source');
SET @sql_cnt_src := IF(@has_cnt_src = 0, 'ALTER TABLE `contests` ADD COLUMN `question_source` VARCHAR(32) NOT NULL DEFAULT ''aptrun_bank'' AFTER `contest_format`', 'SELECT ''contests.question_source already exists''');
PREPARE st FROM @sql_cnt_src; EXECUTE st; DEALLOCATE PREPARE st;

SET @has_cnt_batch := (SELECT COUNT(*) FROM INFORMATION_SCHEMA.COLUMNS WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = 'contests' AND COLUMN_NAME = 'upload_batch_id');
SET @sql_cnt_batch := IF(@has_cnt_batch = 0, 'ALTER TABLE `contests` ADD COLUMN `upload_batch_id` BIGINT UNSIGNED NULL DEFAULT NULL AFTER `question_source`, ADD CONSTRAINT `contests_upload_batch_id_foreign` FOREIGN KEY (`upload_batch_id`) REFERENCES `question_upload_batches` (`id`) ON DELETE SET NULL', 'SELECT ''contests.upload_batch_id already exists''');
PREPARE st FROM @sql_cnt_batch; EXECUTE st; DEALLOCATE PREPARE st;

-- 4b. soft_skill_assessments upload_batch_id (links uploaded Soft Skills sets to their college + TPO batch)
SET @has_ssa_batch := (SELECT COUNT(*) FROM INFORMATION_SCHEMA.COLUMNS WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = 'soft_skill_assessments' AND COLUMN_NAME = 'upload_batch_id');
SET @sql_ssa_batch := IF(@has_ssa_batch = 0, 'ALTER TABLE `soft_skill_assessments` ADD COLUMN `upload_batch_id` BIGINT UNSIGNED NULL DEFAULT NULL AFTER `set_category`, ADD CONSTRAINT `soft_skill_assessments_upload_batch_id_foreign` FOREIGN KEY (`upload_batch_id`) REFERENCES `question_upload_batches` (`id`) ON DELETE SET NULL', 'SELECT ''soft_skill_assessments.upload_batch_id already exists''');
PREPARE st FROM @sql_ssa_batch; EXECUTE st; DEALLOCATE PREPARE st;

-- 5. Backfill provenance defaults cleanly
UPDATE `soft_skill_questions` SET `source_origin` = 'bank' WHERE `source_origin` IS NULL OR `source_origin` = '';
UPDATE `problems` SET `source_origin` = 'bank' WHERE `source_origin` IS NULL OR `source_origin` = '';
UPDATE `contests` SET `question_source` = 'aptrun_bank' WHERE `question_source` IS NULL OR `question_source` = '';

-- 6. Record migration if not already present
SET @next_batch := (SELECT COALESCE(MAX(`batch`), 0) + 1 FROM `migrations`);
INSERT INTO `migrations` (`migration`, `batch`)
SELECT '2026_12_30_100000_create_question_upload_batches_and_provenance', @next_batch
FROM DUAL
WHERE NOT EXISTS (
  SELECT 1 FROM `migrations` WHERE `migration` = '2026_12_30_100000_create_question_upload_batches_and_provenance'
);
INSERT INTO `migrations` (`migration`, `batch`)
SELECT '2026_12_30_120000_add_upload_batch_id_to_soft_skill_assessments_table', @next_batch
FROM DUAL
WHERE NOT EXISTS (
  SELECT 1 FROM `migrations` WHERE `migration` = '2026_12_30_120000_add_upload_batch_id_to_soft_skill_assessments_table'
);

-- 7. Read-only verification
SELECT
  (SELECT COUNT(*) FROM `soft_skill_questions`) AS soft_skill_questions_count,
  (SELECT COUNT(*) FROM `problems`) AS problems_count,
  (SELECT COUNT(*) FROM `question_upload_batches`) AS upload_batches_count;
