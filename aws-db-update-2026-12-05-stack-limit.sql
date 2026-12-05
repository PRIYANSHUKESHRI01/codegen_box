-- AWS MySQL Production Update — Strict 2-Tech-Stack Vault AI Interview Limit + Superadmin +1/+2 Stack Access Grant
-- Safe to run multiple times (idempotent). Run on AWS MySQL/Aurora or via `php artisan migrate --force`.

SET @db = DATABASE();

SET @col_exists = (
    SELECT COUNT(*) FROM information_schema.columns
    WHERE table_schema = @db AND table_name = 'users' AND column_name = 'vault_ai_extra_stacks'
);
SET @sql_add_col = IF(
    @col_exists = 0,
    'ALTER TABLE `users` ADD COLUMN `vault_ai_extra_stacks` SMALLINT UNSIGNED NOT NULL DEFAULT 0 AFTER `vault_ai_invite_sent_at`',
    'SELECT "users.vault_ai_extra_stacks already exists"'
);
PREPARE stmt FROM @sql_add_col;
EXECUTE stmt;
DEALLOCATE PREPARE stmt;

-- Record migration if missing (prevents duplicate artisan migration attempt on AWS)
SET @next_batch = (SELECT IFNULL(MAX(batch), 0) + 1 FROM migrations);
INSERT IGNORE INTO migrations (migration, batch)
VALUES ('2026_12_05_120000_add_vault_ai_extra_stacks_to_users_table', @next_batch);

-- Enable feature flag for audit visibility
INSERT INTO feature_flags (`key`, `name`, `description`, `category`, `enabled`, `created_at`, `updated_at`)
VALUES (
    'vault-two-stack-limit',
    'Vault AI 2-Tech-Stack Limit',
    'Restricts students to 2 attempted Vault AI tech stacks unless Superadmin grants +1 or +2 additional stack slots.',
    'Anti-Cheat',
    1,
    NOW(),
    NOW()
)
ON DUPLICATE KEY UPDATE
    `name` = VALUES(`name`),
    `description` = VALUES(`description`),
    `enabled` = VALUES(`enabled`),
    `updated_at` = NOW();
