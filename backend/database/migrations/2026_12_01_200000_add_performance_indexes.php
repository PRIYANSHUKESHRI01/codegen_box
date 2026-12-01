<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    /**
     * Index definitions grouped by table: [index_name => [column, ...]].
     *
     * @var array<string, array<string, array<int, string>>>
     */
    private array $indexes = [
        'users' => [
            'users_role_college_id_perf_idx' => ['role', 'college_id'],
            'users_role_is_blocked_perf_idx' => ['role', 'is_blocked'],
            'users_role_created_at_perf_idx' => ['role', 'created_at'],
            'users_last_seen_at_perf_idx' => ['last_seen_at'],
            'users_invited_by_company_perf_idx' => ['role', 'invited_by_company_id'],
        ],
        'submissions' => [
            'submissions_submitted_on_perf_idx' => ['submitted_on'],
            'submissions_status_submitted_on_perf_idx' => ['status', 'submitted_on'],
            'submissions_user_created_at_perf_idx' => ['user_id', 'created_at'],
        ],
        'subscriptions' => [
            'subscriptions_status_period_end_perf_idx' => ['status', 'current_period_end'],
        ],
        'contact_requests' => [
            'contact_requests_status_created_at_perf_idx' => ['status', 'created_at'],
        ],
        'newsletter_subscribers' => [
            'newsletter_subscribers_unsubscribed_at_perf_idx' => ['unsubscribed_at'],
        ],
        'activity_logs' => [
            'activity_logs_actor_role_created_at_perf_idx' => ['actor_role', 'created_at'],
            'activity_logs_target_type_created_at_perf_idx' => ['target_type', 'created_at'],
        ],
        'problems' => [
            'problems_difficulty_id_perf_idx' => ['difficulty', 'id'],
        ],
    ];

    public function up(): void
    {
        foreach ($this->indexes as $table => $definitions) {
            if (! Schema::hasTable($table)) {
                continue;
            }

            $existingIndexes = Schema::getIndexes($table);
            $existingNames = array_flip(array_map(static fn (array $idx): string => (string) $idx['name'], $existingIndexes));
            $existingColumnLists = array_flip(array_map(
                static fn (array $idx): string => implode(',', $idx['columns']),
                $existingIndexes
            ));

            Schema::table($table, function (Blueprint $blueprint) use ($table, $definitions, $existingNames, $existingColumnLists): void {
                foreach ($definitions as $indexName => $columns) {
                    if (isset($existingNames[$indexName]) || isset($existingColumnLists[implode(',', $columns)])) {
                        continue;
                    }

                    foreach ($columns as $column) {
                        if (! Schema::hasColumn($table, $column)) {
                            continue 2;
                        }
                    }

                    $blueprint->index($columns, $indexName);
                }
            });
        }
    }

    public function down(): void
    {
        foreach ($this->indexes as $table => $definitions) {
            if (! Schema::hasTable($table)) {
                continue;
            }

            $existingNames = array_flip(array_map(
                static fn (array $idx): string => (string) $idx['name'],
                Schema::getIndexes($table)
            ));

            Schema::table($table, function (Blueprint $blueprint) use ($definitions, $existingNames): void {
                foreach (array_keys($definitions) as $indexName) {
                    if (isset($existingNames[$indexName])) {
                        $blueprint->dropIndex($indexName);
                    }
                }
            });
        }
    }
};
