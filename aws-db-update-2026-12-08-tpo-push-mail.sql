-- AWS MySQL / RDS update script for TPO 24h-7d auto push mail controls
-- Equivalent to running: php artisan migrate --force

-- 1. Add per-college push mail activation toggle (defaults to enabled)
SET @col_exists := (
    SELECT COUNT(*)
    FROM INFORMATION_SCHEMA.COLUMNS
    WHERE TABLE_SCHEMA = DATABASE()
      AND TABLE_NAME = 'colleges'
      AND COLUMN_NAME = 'tpo_push_mail_enabled'
);
SET @sql := IF(
    @col_exists = 0,
    'ALTER TABLE `colleges` ADD COLUMN `tpo_push_mail_enabled` TINYINT(1) NOT NULL DEFAULT 1 AFTER `is_active`',
    'SELECT "tpo_push_mail_enabled already exists"'
);
PREPARE stmt FROM @sql;
EXECUTE stmt;
DEALLOCATE PREPARE stmt;

-- 2. Seed global Superadmin toggle in feature_flags if not present
INSERT INTO `feature_flags` (`key`, `name`, `description`, `category`, `enabled`, `created_at`, `updated_at`)
SELECT
    'tpo-login-push-mail',
    'TPO Auto Push Mail (24h–7d)',
    'Automatically emails onboarded college TPOs every 24 hours if they have not logged in and set their permanent password, stopping automatically after 7 days.',
    'Campus Onboarding',
    1,
    NOW(),
    NOW()
WHERE NOT EXISTS (
    SELECT 1 FROM `feature_flags` WHERE `key` = 'tpo-login-push-mail'
);
