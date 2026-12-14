-- AWS MySQL / RDS update script for Enterprise Cookie Consent audit receipts (`cookie_consents`)
-- Equivalent to running: php artisan migrate --force (migration 2026_12_14_120000_create_cookie_consents_table)

CREATE TABLE IF NOT EXISTS `cookie_consents` (
    `id` BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
    `receipt_id` CHAR(36) NOT NULL,
    `visitor_id` VARCHAR(64) NOT NULL,
    `user_id` BIGINT UNSIGNED NULL DEFAULT NULL,
    `policy_version` VARCHAR(24) NOT NULL,
    `action` VARCHAR(24) NOT NULL,
    `necessary` TINYINT(1) NOT NULL DEFAULT 1,
    `functional` TINYINT(1) NOT NULL DEFAULT 0,
    `analytics` TINYINT(1) NOT NULL DEFAULT 0,
    `marketing` TINYINT(1) NOT NULL DEFAULT 0,
    `gpc_detected` TINYINT(1) NOT NULL DEFAULT 0,
    `dnt_detected` TINYINT(1) NOT NULL DEFAULT 0,
    `source` VARCHAR(32) NOT NULL DEFAULT 'banner',
    `page_path` VARCHAR(255) NULL DEFAULT NULL,
    `ip_hash` CHAR(64) NULL DEFAULT NULL,
    `user_agent` VARCHAR(255) NULL DEFAULT NULL,
    `consented_at` DATETIME NOT NULL,
    `expires_at` DATETIME NOT NULL,
    `created_at` TIMESTAMP NULL DEFAULT NULL,
    `updated_at` TIMESTAMP NULL DEFAULT NULL,
    PRIMARY KEY (`id`),
    UNIQUE KEY `cookie_consents_receipt_id_unique` (`receipt_id`),
    KEY `cookie_consents_visitor_id_index` (`visitor_id`),
    KEY `cookie_consents_policy_version_index` (`policy_version`),
    KEY `cookie_consents_consented_at_index` (`consented_at`),
    KEY `cookie_consents_expires_at_index` (`expires_at`),
    KEY `cc_user_consented_idx` (`user_id`, `consented_at`),
    KEY `cc_visitor_consented_idx` (`visitor_id`, `consented_at`),
    CONSTRAINT `cookie_consents_user_id_foreign` FOREIGN KEY (`user_id`) REFERENCES `users` (`id`) ON DELETE SET NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
