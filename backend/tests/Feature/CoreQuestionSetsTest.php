<?php

namespace Tests\Feature;

use App\Models\College;
use App\Models\CoreQuestion;
use App\Models\CoreQuestionSet;
use App\Models\CoreSubject;
use App\Models\Discipline;
use App\Models\User;
use App\Support\BranchCatalog;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Laravel\Sanctum\Sanctum;
use Tests\TestCase;

class CoreQuestionSetsTest extends TestCase
{
    use RefreshDatabase;

    public function test_dbms_has_20_hard_sets_of_10_questions_and_completing_updates_progress_bar(): void
    {
        Discipline::where('code', 'cse')->update(['is_live' => true, 'live_at' => now()]);
        app(BranchCatalog::class)->flush();

        $college = College::create(['name' => 'Sets College', 'short_code' => 'SET', 'tier' => 'Standard']);
        $student = User::factory()->create([
            'role' => User::ROLE_USER,
            'college_id' => $college->id,
            'branch' => 'CSE',
            'must_change_password' => false,
        ]);

        Sanctum::actingAs($student);

        $dbms = CoreSubject::where('discipline_code', 'cse')->where('code', 'dbms')->firstOrFail();

        // Core home lists sets_count=20, sets_completed=0 for DBMS
        $home = $this->getJson('/api/core')->assertOk();
        $dbmsRow = collect($home->json('subjects'))->firstWhere('id', $dbms->id);
        $this->assertNotNull($dbmsRow);
        $this->assertSame(20, $dbmsRow['sets_count']);
        $this->assertSame(0, $dbmsRow['sets_completed']);

        // Subject sets overview shows 20 sets of 10 questions each = 200 hard set questions
        $overview = $this->getJson("/api/core/subjects/{$dbms->id}/sets")->assertOk();
        $overview->assertJsonPath('summary.sets_total', 20)
            ->assertJsonPath('summary.sets_completed', 0)
            ->assertJsonPath('summary.completion_percent', 0)
            ->assertJsonPath('summary.total_set_questions', 200);

        $sets = $overview->json('sets');
        $this->assertCount(20, $sets);
        foreach ($sets as $set) {
            $this->assertSame(10, $set['question_count']);
            $this->assertSame('hard', $set['difficulty']);
        }

        // Complete Set 1 (all 10 questions in order)
        $set1 = CoreQuestionSet::where('subject_id', $dbms->id)->where('set_number', 1)->firstOrFail();

        for ($i = 1; $i <= 10; $i++) {
            $next = $this->postJson('/api/core/practice/next', ['set_id' => $set1->id])->assertOk();
            $q = $next->json('question');
            $this->assertNotNull($q, "Question {$i} served for Set 1");
            $this->assertSame($i, $next->json('set_progress.current_position'));

            $fullQ = CoreQuestion::findOrFail($q['id']);
            $payload = $fullQ->isNumeric()
                ? ['numeric_value' => $fullQ->numeric_min, 'set_id' => $set1->id]
                : ['selected' => $fullQ->correct, 'set_id' => $set1->id];

            $ans = $this->postJson("/api/core/practice/{$fullQ->id}/answer", $payload)->assertOk();
            $this->assertTrue($ans->json('correct'));
            $this->assertSame($i, $ans->json('set_progress.answered_in_run'));
        }

        // After 10 questions, nextInSet returns question=null and run_completed=true
        $done = $this->postJson('/api/core/practice/next', ['set_id' => $set1->id])->assertOk();
        $this->assertNull($done->json('question'));
        $done->assertJsonPath('set_progress.run_completed', true)
            ->assertJsonPath('set_progress.completed', true)
            ->assertJsonPath('set_progress.best_score_percent', 100);

        // Overview now reports 1 of 20 sets completed (5%)
        $this->getJson("/api/core/subjects/{$dbms->id}/sets")
            ->assertOk()
            ->assertJsonPath('summary.sets_completed', 1)
            ->assertJsonPath('summary.completion_percent', 5)
            ->assertJsonPath('sets.0.completed', true)
            ->assertJsonPath('sets.0.best_score_percent', 100);

        // Retake starts run 2 cleanly without losing completed status
        $this->postJson("/api/core/sets/{$set1->id}/retake")
            ->assertOk()
            ->assertJsonPath('set_progress.current_run', 2)
            ->assertJsonPath('set_progress.answered_in_run', 0)
            ->assertJsonPath('set_progress.completed', true);

        $this->getJson("/api/core/subjects/{$dbms->id}/sets")
            ->assertOk()
            ->assertJsonPath('summary.sets_completed', 1);
    }
}
