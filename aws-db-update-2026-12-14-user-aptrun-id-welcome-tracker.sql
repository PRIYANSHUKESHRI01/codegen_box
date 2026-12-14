-- AWS MySQL / RDS update script for automatic AptRun ID & Welcome Email tracking on `users`
-- Equivalent to running: php artisan migrate --force (migration 2026_12_14_100000_add_welcome_email_tracking_to_users_table)

SET @col_aptrun := (
    SELECT COUNT(*)
    FROM INFORMATION_SCHEMA.COLUMNS
    WHERE TABLE_SCHEMA = DATABASE()
      AND TABLE_NAME = 'users'
      AND COLUMN_NAME = 'aptrun_id'
);
SET @sql_aptrun := IF(
    @col_aptrun = 0,
    'ALTER TABLE `users` ADD COLUMN `aptrun_id` VARCHAR(32) NULL DEFAULT NULL AFTER `id`, ADD UNIQUE KEY `users_aptrun_id_unique` (`aptrun_id`)',
    'SELECT "aptrun_id already exists"'
);
PREPARE stmt_aptrun FROM @sql_aptrun;
EXECUTE stmt_aptrun;
DEALLOCATE PREPARE stmt_aptrun;

SET @col_welcome := (
    SELECT COUNT(*)
    FROM INFORMATION_SCHEMA.COLUMNS
    WHERE TABLE_SCHEMA = DATABASE()
      AND TABLE_NAME = 'users'
      AND COLUMN_NAME = 'welcome_email_sent_at'
);
SET @sql_welcome := IF(
    @col_welcome = 0,
    'ALTER TABLE `users` ADD COLUMN `welcome_email_sent_at` TIMESTAMP NULL DEFAULT NULL AFTER `credentials_email_sent_at`, ADD INDEX `users_welcome_email_sent_at_index` (`welcome_email_sent_at`)',
    'SELECT "welcome_email_sent_at already exists"'
);
PREPARE stmt_welcome FROM @sql_welcome;
EXECUTE stmt_welcome;
DEALLOCATE PREPARE stmt_welcome;

-- Backfill any existing users missing an AptRun ID (safe & idempotent).
UPDATE `users`
SET `aptrun_id` = CONCAT('APTUSR', DATE_FORMAT(COALESCE(`created_at`, NOW()), '%y'), LPAD(`id`, 4, '0'))
WHERE `aptrun_id` IS NULL OR `aptrun_id` = '';

-- Mark pre-deployment existing users as already welcomed so historical users are not re-emailed on deploy.
-- Any NEW row inserted into `users` after this update will have `welcome_email_sent_at IS NULL` and will
-- automatically receive an AptRun ID + Welcome Email via `users:track-new` (every minute) or SSO.
UPDATE `users`
SET `welcome_email_sent_at` = COALESCE(`credentials_email_sent_at`, `created_at`, NOW())
WHERE `welcome_email_sent_at` IS NULL;
