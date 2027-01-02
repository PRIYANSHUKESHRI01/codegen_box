<?php

namespace Tests\Feature;

use App\Models\College;
use App\Models\QuestionUploadBatch;
use App\Models\SoftSkillAssessment;
use App\Models\SoftSkillQuestion;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Http\UploadedFile;
use Laravel\Sanctum\Sanctum;
use Tests\TestCase;

class QuestionUploadAttributionTest extends TestCase
{
    use RefreshDatabase;

    public function test_tpo_soft_skill_upload_grows_shared_bank_and_tags_set_and_questions_with_college_and_tpo_name(): void
    {
        $collegeA = College::create(['name' => 'Apex Engineering College', 'short_code' => 'APEX']);
        $collegeB = College::create(['name' => 'Beacon Institute of Technology', 'short_code' => 'BIT']);

        $tpoA = User::factory()->create([
            'name' => 'Priya Sharma',
            'role' => User::ROLE_ADMIN_TPO,
            'college_id' => $collegeA->id,
        ]);
        $tpoB = User::factory()->create([
            'name' => 'Rohan Verma',
            'role' => User::ROLE_ADMIN_TPO,
            'college_id' => $collegeB->id,
        ]);
        $superAdmin = User::factory()->create([
            'name' => 'Platform Admin',
            'role' => User::ROLE_SUPERADMIN,
        ]);

        $csv = implode("\n", [
            'category,difficulty,question_text,option_a,option_b,option_c,option_d,correct_option,explanation',
            'aptitude,medium,"What is 25% of 480?",100,110,120,130,C,"480 * 0.25 = 120"',
            'reasoning,easy,"Find the next number: 2, 6, 12, 20, ?",28,30,32,34,B,"Differences are 4,6,8,10"',
        ]);

        Sanctum::actingAs($tpoA);
        $res = $this->post('/api/tpo/contests/question-uploads/commit', [
            'file' => UploadedFile::fake()->createWithContent('apex_aptitude_set.csv', $csv),
            'contest_format' => QuestionUploadBatch::FORMAT_SOFT_SKILLS,
            'track' => QuestionUploadBatch::TRACK_COMBINED,
            'title' => 'Apex Campus Aptitude Set',
        ]);

        $res->assertCreated()
            ->assertJsonPath('saved_count', 2)
            ->assertJsonPath('question_set.title', 'Apex Campus Aptitude Set')
            ->assertJsonPath('question_set.uploaded_by.label', 'Uploaded by Apex Engineering College · TPO: Priya Sharma');

        $this->assertDatabaseHas('soft_skill_questions', [
            'question_text' => 'What is 25% of 480?',
            'source_origin' => SoftSkillQuestion::SOURCE_TEMPLATE_UPLOAD,
            'created_by' => $tpoA->id,
            'created_by_college_id' => $collegeA->id,
        ]);

        $this->assertDatabaseHas('soft_skill_assessments', [
            'title' => 'Apex Campus Aptitude Set',
            'is_question_set' => true,
            'status' => SoftSkillAssessment::STATUS_PUBLISHED,
            'created_by' => $tpoA->id,
        ]);

        // Another college's TPO browsing the shared Question Sets sees the new set + attribution tag
        Sanctum::actingAs($tpoB);
        $setsRes = $this->getJson('/api/tpo/contests/soft-skill-question-sets?per_page=all');
        $setsRes->assertOk();
        $foundSet = collect($setsRes->json('sets'))->firstWhere('title', 'Apex Campus Aptitude Set');
        $this->assertNotNull($foundSet);
        $this->assertSame('Uploaded by Apex Engineering College · TPO: Priya Sharma', $foundSet['uploaded_by']['label']);
        $this->assertSame(2, $foundSet['question_count']);

        // Searching by college or TPO name also finds it
        $searchRes = $this->getJson('/api/tpo/contests/soft-skill-question-sets?q=Priya%20Sharma');
        $searchRes->assertOk();
        $this->assertSame(1, count($searchRes->json('sets')));

        // SuperAdmin browsing the Soft Skill Question Bank sees the tag on each uploaded question
        Sanctum::actingAs($superAdmin);
        $bankRes = $this->getJson('/api/admin/contests/soft-skill-question-bank');
        $bankRes->assertOk();
        $foundQ = collect($bankRes->json('questions.data'))->firstWhere('question_text', 'What is 25% of 480?');
        $this->assertNotNull($foundQ);
        $this->assertSame('Uploaded by Apex Engineering College · TPO: Priya Sharma', $foundQ['uploaded_by']['label']);
    }
}
