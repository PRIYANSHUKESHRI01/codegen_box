-- AWS MySQL / RDS update script for Landing Page Festival Animations (`festivals`)
-- Equivalent to running: php artisan migrate --force (migration 2026_12_16_120000_create_festivals_table)

CREATE TABLE IF NOT EXISTS `festivals` (
    `id` BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
    `key` VARCHAR(64) NOT NULL,
    `name` VARCHAR(100) NOT NULL,
    `is_active` TINYINT(1) NOT NULL DEFAULT 0,
    `config` JSON NULL DEFAULT NULL,
    `updated_by` BIGINT UNSIGNED NULL DEFAULT NULL,
    `created_at` TIMESTAMP NULL DEFAULT NULL,
    `updated_at` TIMESTAMP NULL DEFAULT NULL,
    PRIMARY KEY (`id`),
    UNIQUE KEY `festivals_key_unique` (`key`),
    KEY `festivals_is_active_index` (`is_active`),
    CONSTRAINT `festivals_updated_by_foreign` FOREIGN KEY (`updated_by`) REFERENCES `users` (`id`) ON DELETE SET NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

INSERT IGNORE INTO `festivals` (`key`, `name`, `is_active`, `config`, `created_at`, `updated_at`) VALUES
('christmas', 'Christmas', 1, '{"intensity":"balanced","snow_enabled":true,"logo_accent":true,"banner_garland":true}', NOW(), NOW()),
('new_year', 'New Year', 0, '{"intensity":"balanced","show_greeting":true}', NOW(), NOW()),
('diwali', 'Diwali', 0, '{"intensity":"balanced","show_greeting":true}', NOW(), NOW()),
('holi', 'Holi', 0, '{"intensity":"balanced","show_greeting":true}', NOW(), NOW()),
('eid', 'Eid', 0, '{"intensity":"balanced","show_greeting":true}', NOW(), NOW()),
('independence_day', 'Independence Day', 0, '{"intensity":"subtle","show_greeting":true}', NOW(), NOW());
