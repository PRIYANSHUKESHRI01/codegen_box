-- AWS MySQL / RDS update script for Mellow Vault 90% -> Vault AI Interview 12h/7d push mail tracking
-- Equivalent to running: php artisan migrate --force

SET @col1 := (
    SELECT COUNT(*)
    FROM INFORMATION_SCHEMA.COLUMNS
    WHERE TABLE_SCHEMA = DATABASE()
      AND TABLE_NAME = 'users'
      AND COLUMN_NAME = 'vault_ai_reminder_count'
);
SET @sql1 := IF(
    @col1 = 0,
    'ALTER TABLE `users` ADD COLUMN `vault_ai_reminder_count` SMALLINT UNSIGNED NOT NULL DEFAULT 0 AFTER `vault_ai_invite_stack_key`',
    'SELECT "vault_ai_reminder_count already exists"'
);
PREPARE stmt1 FROM @sql1;
EXECUTE stmt1;
DEALLOCATE PREPARE stmt1;

SET @col2 := (
    SELECT COUNT(*)
    FROM INFORMATION_SCHEMA.COLUMNS
    WHERE TABLE_SCHEMA = DATABASE()
      AND TABLE_NAME = 'users'
      AND COLUMN_NAME = 'vault_ai_reminded_at'
);
SET @sql2 := IF(
    @col2 = 0,
    'ALTER TABLE `users` ADD COLUMN `vault_ai_reminded_at` TIMESTAMP NULL DEFAULT NULL AFTER `vault_ai_reminder_count`, ADD INDEX `users_vault_ai_reminded_at_index` (`vault_ai_reminded_at`)',
    'SELECT "vault_ai_reminded_at already exists"'
);
PREPARE stmt2 FROM @sql2;
EXECUTE stmt2;
DEALLOCATE PREPARE stmt2;
