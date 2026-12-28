<?php

namespace Tests\Feature;

use App\Models\LearningStudioThread;
use App\Models\User;
use App\Services\GeminiStudyStudioService;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\Schema;
use Laravel\Sanctum\Sanctum;
use Mockery;
use Tests\TestCase;

class LearningStudioTest extends TestCase
{
    use RefreshDatabase;

    public function test_studio_bootstrap_returns_seeded_templates_and_survives_missing_tables(): void
    {
        $student = User::factory()->create(['role' => User::ROLE_USER]);
        Sanctum::actingAs($student);

        $res = $this->getJson('/api/learning-centre/studio')
            ->assertOk()
            ->assertJsonPath('studio_ready', true);

        $slugs = collect($res->json('templates'))->pluck('slug')->all();
        $this->assertContains('flashcard-quiz-forge', $slugs);
        $this->assertContains('answer-code-reviewer', $slugs);
        $this->assertContains('interview-roleplay-studio', $slugs);
        $this->assertContains('aptitude-reasoning-lab', $slugs);

        // Even if the studio tables have not been migrated yet, bootstrap must not throw SQLSTATE 42S02.
        Schema::dropIfExists('learning_studio_messages');
        Schema::dropIfExists('learning_studio_threads');
        Schema::dropIfExists('learning_studio_templates');

        $fallback = $this->getJson('/api/learning-centre/studio')
            ->assertOk()
            ->assertJsonPath('studio_ready', false);

        $this->assertNotEmpty($fallback->json('templates'));
        $this->assertSame([], $fallback->json('threads'));
    }

    public function test_student_can_create_and_generate_structured_study_pack(): void
    {
        $student = User::factory()->create(['role' => User::ROLE_USER]);
        Sanctum::actingAs($student);

        $mockStudio = Mockery::mock(GeminiStudyStudioService::class);
        $mockStudio->shouldReceive('chat')->once()->andReturn([
            'content' => '### ACID Overview\nTransactions preserve atomicity, consistency, isolation, and durability.',
            'thinking_summary' => null,
            'structured_payload' => [
                'key_takeaways' => ['Atomicity is all-or-nothing', 'Isolation prevents dirty reads'],
                'flashcards' => [
                    ['front' => 'What does Atomicity guarantee?', 'back' => 'Either all operations commit or none take effect.', 'hint' => 'All or nothing'],
                ],
                'quiz' => [
                    [
                        'question' => 'Which ACID property ensures committed data survives a crash?',
                        'options' => ['Atomicity', 'Consistency', 'Isolation', 'Durability'],
                        'correct_index' => 3,
                        'explanation' => 'Durability guarantees persisted commits survive crashes.',
                    ],
                ],
                'follow_ups' => [],
            ],
            'model_used' => 'gemini-2.5-flash',
            'input_tokens' => 120,
            'output_tokens' => 240,
            'latency_ms' => 450,
        ]);
        $this->app->instance(GeminiStudyStudioService::class, $mockStudio);

        $created = $this->postJson('/api/learning-centre/studio/threads', [
            'template_slug' => 'flashcard-quiz-forge',
            'title' => 'Flashcards: ACID properties',
            'mode' => 'flashcards',
        ])->assertCreated();

        $threadId = $created->json('thread.id');

        $this->postJson("/api/learning-centre/studio/threads/{$threadId}/messages", [
            'message' => 'Build an interactive revision study pack for ACID properties.',
        ])
            ->assertCreated()
            ->assertJsonPath('model_message.structured_payload.flashcards.0.front', 'What does Atomicity guarantee?')
            ->assertJsonPath('model_message.structured_payload.quiz.0.correct_index', 3);

        $this->assertDatabaseHas('learning_studio_threads', [
            'id' => $threadId,
            'user_id' => $student->id,
            'mode' => 'flashcards',
        ]);
    }

    public function test_student_cannot_access_another_students_studio_thread(): void
    {
        $owner = User::factory()->create(['role' => User::ROLE_USER]);
        $other = User::factory()->create(['role' => User::ROLE_USER]);

        $thread = LearningStudioThread::create([
            'user_id' => $owner->id,
            'title' => 'Private Pack',
            'mode' => 'flashcards',
            'model' => 'gemini-2.5-flash',
            'thinking_level' => 'medium',
            'temperature' => 0.5,
            'response_style' => 'guided',
        ]);

        Sanctum::actingAs($other);
        $this->getJson("/api/learning-centre/studio/threads/{$thread->id}")->assertNotFound();
    }
}
