-- AWS MySQL Production Update — Vault AI Proctoring Disqualification Columns
-- Safe to run multiple times (idempotent).

SET @db = DATABASE();

SET @c1 = (SELECT COUNT(*) FROM information_schema.columns WHERE table_schema = @db AND table_name = 'users' AND column_name = 'vault_ai_disqualified_at');
SET @s1 = IF(@c1 = 0, 'ALTER TABLE `users` ADD COLUMN `vault_ai_disqualified_at` TIMESTAMP NULL DEFAULT NULL AFTER `vault_ai_extra_stacks`', 'SELECT "vault_ai_disqualified_at exists"');
PREPARE p1 FROM @s1; EXECUTE p1; DEALLOCATE PREPARE p1;

SET @c2 = (SELECT COUNT(*) FROM information_schema.columns WHERE table_schema = @db AND table_name = 'users' AND column_name = 'vault_ai_disqualified_reason');
SET @s2 = IF(@c2 = 0, 'ALTER TABLE `users` ADD COLUMN `vault_ai_disqualified_reason` VARCHAR(500) NULL DEFAULT NULL AFTER `vault_ai_disqualified_at`', 'SELECT "vault_ai_disqualified_reason exists"');
PREPARE p2 FROM @s2; EXECUTE p2; DEALLOCATE PREPARE p2;

SET @c3 = (SELECT COUNT(*) FROM information_schema.columns WHERE table_schema = @db AND table_name = 'users' AND column_name = 'vault_ai_disqualified_by');
SET @s3 = IF(@c3 = 0, 'ALTER TABLE `users` ADD COLUMN `vault_ai_disqualified_by` BIGINT UNSIGNED NULL DEFAULT NULL AFTER `vault_ai_disqualified_reason`', 'SELECT "vault_ai_disqualified_by exists"');
PREPARE p3 FROM @s3; EXECUTE p3; DEALLOCATE PREPARE p3;

SET @next_batch = (SELECT IFNULL(MAX(batch), 0) + 1 FROM migrations);
INSERT IGNORE INTO migrations (migration, batch)
VALUES ('2026_12_05_140000_add_vault_ai_disqualification_to_users_table', @next_batch);
