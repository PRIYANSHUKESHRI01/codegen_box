<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;

/**
 * Upgrades `support_tickets` into a real-time, two-way SuperAdmin Support Desk:
 * - Tracks `reviewed_at`, `replied_at`, `closed_at`, `last_activity_at`, `replied_by_id`, and `user_unread`.
 * - Adds `support_ticket_replies` for chronological staff (`support@aptrun.com`) and student follow-up messages.
 */
return new class extends Migration
{
    public function up(): void
    {
        if (Schema::hasTable('support_tickets')) {
            Schema::table('support_tickets', function (Blueprint $table) {
                if (! Schema::hasColumn('support_tickets', 'reviewed_at')) {
                    $table->timestamp('reviewed_at')->nullable()->after('status');
                }
                if (! Schema::hasColumn('support_tickets', 'replied_at')) {
                    $table->timestamp('replied_at')->nullable()->after('reviewed_at');
                }
                if (! Schema::hasColumn('support_tickets', 'closed_at')) {
                    $table->timestamp('closed_at')->nullable()->after('resolved_at');
                }
                if (! Schema::hasColumn('support_tickets', 'last_activity_at')) {
                    $table->timestamp('last_activity_at')->nullable()->after('closed_at')->index();
                }
                if (! Schema::hasColumn('support_tickets', 'replied_by_id')) {
                    $table->foreignId('replied_by_id')->nullable()->after('last_activity_at')->constrained('users')->nullOnDelete();
                }
                if (! Schema::hasColumn('support_tickets', 'user_unread')) {
                    $table->boolean('user_unread')->default(false)->after('replied_by_id')->index();
                }
            });

            DB::table('support_tickets')
                ->whereNull('last_activity_at')
                ->update(['last_activity_at' => DB::raw('COALESCE(updated_at, created_at)')]);
        }

        if (! Schema::hasTable('support_ticket_replies')) {
            Schema::create('support_ticket_replies', function (Blueprint $table) {
                $table->id();
                $table->foreignId('support_ticket_id')->constrained('support_tickets')->cascadeOnDelete();
                $table->foreignId('user_id')->nullable()->constrained('users')->nullOnDelete();
                $table->string('sender_type', 20)->default('staff')->index(); // staff | student
                $table->string('sender_name', 120);
                $table->string('sender_email', 150)->nullable();
                $table->text('message');
                $table->boolean('email_sent')->default(false);
                $table->timestamp('email_sent_at')->nullable();
                $table->timestamps();
            });
        }
    }

    public function down(): void
    {
        Schema::dropIfExists('support_ticket_replies');

        if (Schema::hasTable('support_tickets')) {
            Schema::table('support_tickets', function (Blueprint $table) {
                if (Schema::hasColumn('support_tickets', 'replied_by_id')) {
                    $table->dropConstrainedForeignId('replied_by_id');
                }
                foreach (['reviewed_at', 'replied_at', 'closed_at', 'last_activity_at', 'user_unread'] as $col) {
                    if (Schema::hasColumn('support_tickets', $col)) {
                        $table->dropColumn($col);
                    }
                }
            });
        }
    }
};
