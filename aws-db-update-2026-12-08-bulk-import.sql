-- Production MySQL update for Department -> Year -> Branch Bulk Student Import (2026-12-08)
-- Idempotent: safe to run on an already-migrated database.

SET @db = DATABASE();

-- 1. Add branch_code to student_imports if missing
SET @c1 = (
  SELECT COUNT(*)
  FROM information_schema.columns
  WHERE table_schema = @db
    AND table_name = 'student_imports'
    AND column_name = 'branch_code'
);
SET @sc1 = IF(
  @c1 = 0,
  'ALTER TABLE `student_imports` ADD COLUMN `branch_code` VARCHAR(40) NULL AFTER `study_year`',
  'SELECT "branch_code exists"'
);
PREPARE p1 FROM @sc1; EXECUTE p1; DEALLOCATE PREPARE p1;

-- 2. Add composite index for college import history if missing
SET @idx1 = (
  SELECT COUNT(*)
  FROM information_schema.statistics
  WHERE table_schema = @db
    AND table_name = 'student_imports'
    AND index_name = 'student_imports_college_created_index'
);
SET @sidx1 = IF(
  @idx1 = 0,
  'ALTER TABLE `student_imports` ADD INDEX `student_imports_college_created_index` (`college_id`, `created_at`)',
  'SELECT "student_imports_college_created_index exists"'
);
PREPARE pidx1 FROM @sidx1; EXECUTE pidx1; DEALLOCATE PREPARE pidx1;

-- 3. Ensure every college has at least one row in college_departments (fallback: engineering)
INSERT IGNORE INTO `college_departments` (`college_id`, `department_code`, `created_at`, `updated_at`)
SELECT c.`id`, 'engineering', NOW(), NOW()
FROM `colleges` c
LEFT JOIN `college_departments` cd ON cd.`college_id` = c.`id`
WHERE cd.`id` IS NULL;

-- 4. Record Laravel migration so `php artisan migrate` skips re-running it
SET @next_batch = (SELECT IFNULL(MAX(batch), 0) + 1 FROM migrations);
INSERT IGNORE INTO migrations (migration, batch)
VALUES ('2026_12_08_100000_add_branch_code_to_student_imports_table', @next_batch);
