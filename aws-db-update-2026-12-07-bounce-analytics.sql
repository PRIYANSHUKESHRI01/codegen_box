-- AWS MySQL Production Update — Bounce Check, Exit Pages & Friction Tracking
-- Safe to run multiple times (idempotent).

SET @db = DATABASE();

-- activity_visits columns
SET @v1 = (SELECT COUNT(*) FROM information_schema.columns WHERE table_schema = @db AND table_name = 'activity_visits' AND column_name = 'entry_section');
SET @sv1 = IF(@v1 = 0, 'ALTER TABLE `activity_visits` ADD COLUMN `entry_section` VARCHAR(80) NULL AFTER `entry_path`', 'SELECT "entry_section exists"');
PREPARE pv1 FROM @sv1; EXECUTE pv1; DEALLOCATE PREPARE pv1;

SET @v2 = (SELECT COUNT(*) FROM information_schema.columns WHERE table_schema = @db AND table_name = 'activity_visits' AND column_name = 'exit_path');
SET @sv2 = IF(@v2 = 0, 'ALTER TABLE `activity_visits` ADD COLUMN `exit_path` VARCHAR(190) NULL AFTER `current_section`', 'SELECT "exit_path exists"');
PREPARE pv2 FROM @sv2; EXECUTE pv2; DEALLOCATE PREPARE pv2;

SET @v3 = (SELECT COUNT(*) FROM information_schema.columns WHERE table_schema = @db AND table_name = 'activity_visits' AND column_name = 'exit_section');
SET @sv3 = IF(@v3 = 0, 'ALTER TABLE `activity_visits` ADD COLUMN `exit_section` VARCHAR(80) NULL AFTER `exit_path`', 'SELECT "exit_section exists"');
PREPARE pv3 FROM @sv3; EXECUTE pv3; DEALLOCATE PREPARE pv3;

SET @v4 = (SELECT COUNT(*) FROM information_schema.columns WHERE table_schema = @db AND table_name = 'activity_visits' AND column_name = 'is_bounce');
SET @sv4 = IF(@v4 = 0, 'ALTER TABLE `activity_visits` ADD COLUMN `is_bounce` TINYINT(1) NOT NULL DEFAULT 1 AFTER `pages`', 'SELECT "is_bounce exists"');
PREPARE pv4 FROM @sv4; EXECUTE pv4; DEALLOCATE PREPARE pv4;

SET @v5 = (SELECT COUNT(*) FROM information_schema.columns WHERE table_schema = @db AND table_name = 'activity_visits' AND column_name = 'duration_seconds');
SET @sv5 = IF(@v5 = 0, 'ALTER TABLE `activity_visits` ADD COLUMN `duration_seconds` INT UNSIGNED NOT NULL DEFAULT 0 AFTER `active_seconds`', 'SELECT "duration_seconds exists"');
PREPARE pv5 FROM @sv5; EXECUTE pv5; DEALLOCATE PREPARE pv5;

-- activity_page_views columns
SET @p1 = (SELECT COUNT(*) FROM information_schema.columns WHERE table_schema = @db AND table_name = 'activity_page_views' AND column_name = 'prev_path');
SET @sp1 = IF(@p1 = 0, 'ALTER TABLE `activity_page_views` ADD COLUMN `prev_path` VARCHAR(190) NULL AFTER `section`', 'SELECT "prev_path exists"');
PREPARE pp1 FROM @sp1; EXECUTE pp1; DEALLOCATE PREPARE pp1;

SET @p2 = (SELECT COUNT(*) FROM information_schema.columns WHERE table_schema = @db AND table_name = 'activity_page_views' AND column_name = 'is_exit');
SET @sp2 = IF(@p2 = 0, 'ALTER TABLE `activity_page_views` ADD COLUMN `is_exit` TINYINT(1) NOT NULL DEFAULT 0 AFTER `max_scroll`', 'SELECT "is_exit exists"');
PREPARE pp2 FROM @sp2; EXECUTE pp2; DEALLOCATE PREPARE pp2;

SET @p3 = (SELECT COUNT(*) FROM information_schema.columns WHERE table_schema = @db AND table_name = 'activity_page_views' AND column_name = 'quick_back');
SET @sp3 = IF(@p3 = 0, 'ALTER TABLE `activity_page_views` ADD COLUMN `quick_back` TINYINT(1) NOT NULL DEFAULT 0 AFTER `is_exit`', 'SELECT "quick_back exists"');
PREPARE pp3 FROM @sp3; EXECUTE pp3; DEALLOCATE PREPARE pp3;

SET @p4 = (SELECT COUNT(*) FROM information_schema.columns WHERE table_schema = @db AND table_name = 'activity_page_views' AND column_name = 'rage_clicks');
SET @sp4 = IF(@p4 = 0, 'ALTER TABLE `activity_page_views` ADD COLUMN `rage_clicks` SMALLINT UNSIGNED NOT NULL DEFAULT 0 AFTER `quick_back`', 'SELECT "rage_clicks exists"');
PREPARE pp4 FROM @sp4; EXECUTE pp4; DEALLOCATE PREPARE pp4;

SET @p5 = (SELECT COUNT(*) FROM information_schema.columns WHERE table_schema = @db AND table_name = 'activity_page_views' AND column_name = 'leaving_reported');
SET @sp5 = IF(@p5 = 0, 'ALTER TABLE `activity_page_views` ADD COLUMN `leaving_reported` TINYINT(1) NOT NULL DEFAULT 0 AFTER `rage_clicks`', 'SELECT "leaving_reported exists"');
PREPARE pp5 FROM @sp5; EXECUTE pp5; DEALLOCATE PREPARE pp5;

-- Backfill existing rows cleanly
UPDATE `activity_visits`
SET
  `exit_path` = COALESCE(`exit_path`, `current_path`),
  `exit_section` = COALESCE(`exit_section`, `current_section`),
  `is_bounce` = CASE WHEN `pages` <= 1 THEN 1 ELSE 0 END,
  `duration_seconds` = GREATEST(`active_seconds`, TIMESTAMPDIFF(SECOND, `started_at`, `last_seen_at`))
WHERE `exit_path` IS NULL;

SET @next_batch = (SELECT IFNULL(MAX(batch), 0) + 1 FROM migrations);
INSERT IGNORE INTO migrations (migration, batch)
VALUES ('2026_12_07_100000_add_bounce_and_friction_to_activity_tables', @next_batch);
