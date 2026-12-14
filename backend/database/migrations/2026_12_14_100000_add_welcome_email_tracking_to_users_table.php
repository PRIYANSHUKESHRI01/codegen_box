<?php

use App\Models\User;
use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;

/**
 * Adds `welcome_email_sent_at` on `users` so both Eloquent-created accounts and
 * direct DB-inserted users (e.g. from Mellow Vault) can be tracked reliably for
 * automatic `aptrun_id` assignment and one-time welcome email delivery.
 */
return new class extends Migration
{
    public function up(): void
    {
        Schema::table('users', function (Blueprint $table) {
            if (! Schema::hasColumn('users', 'aptrun_id')) {
                $table->string('aptrun_id', 32)->nullable()->unique()->after('id');
            }

            if (! Schema::hasColumn('users', 'welcome_email_sent_at')) {
                $col = $table->timestamp('welcome_email_sent_at')->nullable()->index();
                if (Schema::hasColumn('users', 'credentials_email_sent_at')) {
                    $col->after('credentials_email_sent_at');
                }
            }
        });

        // Backfill missing AptRun IDs and mark pre-deployment accounts as already
        // welcomed so upgrading production never mails historical accounts.
        $now = now();
        DB::table('users')
            ->orderBy('id')
            ->select(['id', 'aptrun_id', 'created_at', 'credentials_email_sent_at', 'welcome_email_sent_at'])
            ->chunkById(500, function ($rows) use ($now) {
                foreach ($rows as $row) {
                    $updates = [];

                    if (empty($row->aptrun_id)) {
                        $updates['aptrun_id'] = User::formatAptrunId((int) $row->id, $row->created_at);
                    }

                    if ($row->welcome_email_sent_at === null) {
                        $updates['welcome_email_sent_at'] = $row->credentials_email_sent_at ?? $row->created_at ?? $now;
                    }

                    if ($updates !== []) {
                        DB::table('users')->where('id', $row->id)->update($updates);
                    }
                }
            });
    }

    public function down(): void
    {
        Schema::table('users', function (Blueprint $table) {
            if (Schema::hasColumn('users', 'welcome_email_sent_at')) {
                $table->dropIndex(['welcome_email_sent_at']);
                $table->dropColumn('welcome_email_sent_at');
            }
        });
    }
};
