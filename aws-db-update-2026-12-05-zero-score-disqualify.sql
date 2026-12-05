-- AWS MySQL Production Update — Disqualification Score Zeroing & Result Ledger Columns
-- Safe to run multiple times (idempotent).

SET @db = DATABASE();

SET @c1 = (SELECT COUNT(*) FROM information_schema.columns WHERE table_schema = @db AND table_name = 'vault_ai_results' AND column_name = 'disqualified_at');
SET @s1 = IF(@c1 = 0, 'ALTER TABLE `vault_ai_results` ADD COLUMN `disqualified_at` DATETIME NULL DEFAULT NULL AFTER `ever_qualified`', 'SELECT "disqualified_at exists"');
PREPARE p1 FROM @s1; EXECUTE p1; DEALLOCATE PREPARE p1;

SET @c2 = (SELECT COUNT(*) FROM information_schema.columns WHERE table_schema = @db AND table_name = 'vault_ai_results' AND column_name = 'disqualification_reason');
SET @s2 = IF(@c2 = 0, 'ALTER TABLE `vault_ai_results` ADD COLUMN `disqualification_reason` VARCHAR(500) NULL DEFAULT NULL AFTER `disqualified_at`', 'SELECT "disqualification_reason exists"');
PREPARE p2 FROM @s2; EXECUTE p2; DEALLOCATE PREPARE p2;

SET @c3 = (SELECT COUNT(*) FROM information_schema.columns WHERE table_schema = @db AND table_name = 'vault_ai_results' AND column_name = 'disqualified_by');
SET @s3 = IF(@c3 = 0, 'ALTER TABLE `vault_ai_results` ADD COLUMN `disqualified_by` BIGINT UNSIGNED NULL DEFAULT NULL AFTER `disqualification_reason`', 'SELECT "disqualified_by exists"');
PREPARE p3 FROM @s3; EXECUTE p3; DEALLOCATE PREPARE p3;

-- Ensure any already-disqualified users have 0 scores across ledger & users
UPDATE `users`
SET `vault_ai_score` = 0, `vault_ai_scored_at` = COALESCE(`vault_ai_disqualified_at`, NOW())
WHERE `vault_ai_disqualified_at` IS NOT NULL;

UPDATE `vault_ai_results` r
INNER JOIN `users` u ON u.`id` = r.`user_id`
SET
  r.`best_average` = 0,
  r.`last_average` = 0,
  r.`best_scores` = JSON_OBJECT('1', 0, '2', 0, '3', 0),
  r.`last_scores` = JSON_OBJECT('1', 0, '2', 0, '3', 0),
  r.`status` = 'disqualified',
  r.`ever_qualified` = 0,
  r.`disqualified_at` = COALESCE(r.`disqualified_at`, u.`vault_ai_disqualified_at`),
  r.`disqualification_reason` = COALESCE(r.`disqualification_reason`, u.`vault_ai_disqualified_reason`),
  r.`disqualified_by` = COALESCE(r.`disqualified_by`, u.`vault_ai_disqualified_by`),
  r.`report_id` = NULL,
  r.`report_generated_at` = NULL
WHERE u.`vault_ai_disqualified_at` IS NOT NULL;

SET @next_batch = (SELECT IFNULL(MAX(batch), 0) + 1 FROM migrations);
INSERT IGNORE INTO migrations (migration, batch)
VALUES ('2026_12_05_160000_add_disqualification_fields_to_vault_ai_results_table', @next_batch);
