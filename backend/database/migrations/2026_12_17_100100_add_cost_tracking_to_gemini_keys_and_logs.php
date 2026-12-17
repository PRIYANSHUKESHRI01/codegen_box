<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        if (Schema::hasTable('gemini_api_keys')) {
            Schema::table('gemini_api_keys', function (Blueprint $table) {
                if (! Schema::hasColumn('gemini_api_keys', 'input_tokens')) {
                    $table->unsignedBigInteger('input_tokens')->default(0)->after('failed_requests');
                }
                if (! Schema::hasColumn('gemini_api_keys', 'output_tokens')) {
                    $table->unsignedBigInteger('output_tokens')->default(0)->after('input_tokens');
                }
                if (! Schema::hasColumn('gemini_api_keys', 'estimated_cost_usd')) {
                    $table->decimal('estimated_cost_usd', 12, 6)->default(0)->after('output_tokens');
                }
            });
        }

        if (! Schema::hasTable('gemini_usage_logs')) {
            Schema::create('gemini_usage_logs', function (Blueprint $table) {
                $table->id();
                $table->foreignId('gemini_api_key_id')->nullable()->constrained('gemini_api_keys')->nullOnDelete();
                $table->string('model', 80)->default('gemini-2.5-flash');
                $table->string('feature', 60)->default('general');
                $table->unsignedSmallInteger('status_code')->default(200);
                $table->boolean('success')->default(true);
                $table->unsignedInteger('input_tokens')->default(0);
                $table->unsignedInteger('audio_input_tokens')->default(0);
                $table->unsignedInteger('output_tokens')->default(0);
                $table->unsignedInteger('audio_output_tokens')->default(0);
                $table->unsignedInteger('thinking_tokens')->default(0);
                $table->decimal('cost_usd', 12, 6)->default(0);
                $table->timestamp('created_at')->useCurrent();

                $table->index(['created_at']);
                $table->index(['gemini_api_key_id', 'created_at']);
                $table->index(['feature', 'created_at']);
                $table->index(['model', 'created_at']);
            });
        }
    }

    public function down(): void
    {
        Schema::dropIfExists('gemini_usage_logs');

        if (Schema::hasTable('gemini_api_keys')) {
            Schema::table('gemini_api_keys', function (Blueprint $table) {
                foreach (['estimated_cost_usd', 'output_tokens', 'input_tokens'] as $col) {
                    if (Schema::hasColumn('gemini_api_keys', $col)) {
                        $table->dropColumn($col);
                    }
                }
            });
        }
    }
};
