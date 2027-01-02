<?php

namespace Tests\Feature;

use App\Models\College;
use App\Models\Company;
use App\Models\Plan;
use App\Models\Submission;
use App\Models\User;
use Database\Seeders\AccenturePlacementSeeder;
use Database\Seeders\PlanSeeder;
use Database\Seeders\ProblemSeeder;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Tests\Concerns\CreatesCodingActivityFixtures;
use Tests\TestCase;

class CompanyPrepTest extends TestCase
{
    use CreatesCodingActivityFixtures;
    use RefreshDatabase;

    protected function setUp(): void
    {
        parent::setUp();
        $this->seed(PlanSeeder::class);
        $this->seed(ProblemSeeder::class);
        $this->seed(AccenturePlacementSeeder::class);
    }

    public function test_user_can_list_companies_with_prep_questions(): void
    {
        $apex = College::create([
            'short_code' => 'APEX',
            'name' => 'Apex Institute',
            'tier' => 'Academic Enterprise',
        ]);

        $student = User::create([
            'name' => 'Alex Chen',
            'email' => 'alex@example.com',
            'password' => bcrypt('password'),
            'role' => User::ROLE_USER,
            'college_id' => $apex->id,
        ]);

        $response = $this->actingAs($student)->getJson('/api/company-prep');

        $response->assertOk();
        $response->assertJsonStructure([
            'companies' => [
                '*' => [
                    'id',
                    'name',
                    'slug',
                    'logo',
                    'industry',
                    'prep_questions_count',
                    'recommended_problems_count',
                    'years',
                    'rounds',
                    'categories',
                    'has_live_drive',
                ],
            ],
        ]);

        $companies = collect($response->json('companies'));
        $accenture = $companies->firstWhere('slug', 'accenture');

        $this->assertNotNull($accenture);
        $this->assertSame('Accenture', $accenture['name']);
        $this->assertGreaterThanOrEqual(40, $accenture['prep_questions_count']);
        $this->assertContains(2025, $accenture['years']);
        $this->assertContains('Communication Assessment', $accenture['rounds']);
        $this->assertContains('Coding Assessment', $accenture['rounds']);
    }

    public function test_catalogue_breakdown_adds_up_to_the_company_totals(): void
    {
        $student = User::create([
            'name' => 'Alex Chen',
            'email' => 'alex@example.com',
            'password' => bcrypt('password'),
            'role' => User::ROLE_USER,
        ]);

        $companies = collect($this->actingAs($student)->getJson('/api/company-prep')->assertOk()->json('companies'));
        $accenture = $companies->firstWhere('slug', 'accenture');
        $breakdown = collect($accenture['breakdown']);

        $this->assertNotEmpty($breakdown);
        $this->assertSame($accenture['prep_questions_count'], $breakdown->sum('count'));
        $this->assertEqualsCanonicalizing($accenture['years'], $breakdown->pluck('year')->unique()->values()->all());
        $this->assertEqualsCanonicalizing($accenture['rounds'], $breakdown->pluck('round')->filter()->unique()->values()->all());
        $this->assertEqualsCanonicalizing($accenture['categories'], $breakdown->pluck('category')->unique()->values()->all());
    }

    public function test_breakdown_keeps_round_year_and_category_together_and_rounds_follow_the_drive_order(): void
    {
        $student = User::create([
            'name' => 'Alex Chen',
            'email' => 'alex@example.com',
            'password' => bcrypt('password'),
            'role' => User::ROLE_USER,
        ]);

        $company = Company::create(['name' => 'Combo Co', 'slug' => 'combo-co', 'industry' => 'Testing', 'is_active' => true]);

        // Authored in drive order — the later round sorts first alphabetically, so a name sort would flip them.
        $company->prepQuestions()->create(['asked_year' => 2024, 'category' => 'Technical', 'round_name' => 'Technical Round', 'question' => 'Q1', 'display_order' => 1]);
        $company->prepQuestions()->create(['asked_year' => 2024, 'category' => 'Technical', 'round_name' => 'Technical Round', 'question' => 'Q2', 'display_order' => 2]);
        $company->prepQuestions()->create(['asked_year' => 2025, 'category' => 'Aptitude', 'round_name' => 'Aptitude Round', 'question' => 'Q3', 'display_order' => 3]);
        $company->prepQuestions()->create(['asked_year' => 2025, 'category' => 'HR', 'round_name' => null, 'question' => 'Q4', 'display_order' => 4]);

        $combo = collect($this->actingAs($student)->getJson('/api/company-prep')->assertOk()->json('companies'))->firstWhere('slug', 'combo-co');

        $this->assertSame(['Technical Round', 'Aptitude Round'], $combo['rounds']);
        $this->assertSame([2025, 2024], $combo['years']);
        $this->assertEqualsCanonicalizing([
            ['round' => 'Technical Round', 'category' => 'Technical', 'year' => 2024, 'count' => 2],
            ['round' => 'Aptitude Round', 'category' => 'Aptitude', 'year' => 2025, 'count' => 1],
            ['round' => null, 'category' => 'HR', 'year' => 2025, 'count' => 1],
        ], $combo['breakdown']);
    }

    public function test_recommended_problems_map_to_real_problems_and_know_what_this_student_solved(): void
    {
        $student = User::create(['name' => 'Alex Chen', 'email' => 'alex@example.com', 'password' => bcrypt('password'), 'role' => User::ROLE_USER]);
        $other = User::create(['name' => 'Sam Roe', 'email' => 'sam@example.com', 'password' => bcrypt('password'), 'role' => User::ROLE_USER]);

        $company = Company::create(['name' => 'Map Co', 'slug' => 'map-co', 'industry' => 'Testing', 'is_active' => true]);
        $solved = $this->makeProblem('easy');
        $attempted = $this->makeProblem('medium');
        $company->recommendedProblems()->create(['problem_slug' => $solved->slug, 'topic_tag' => 'Arrays', 'priority' => 1]);
        $company->recommendedProblems()->create(['problem_slug' => $attempted->slug, 'topic_tag' => 'Strings', 'priority' => 2]);
        $company->recommendedProblems()->create(['problem_slug' => 'not-in-the-catalogue', 'topic_tag' => 'Ghost', 'priority' => 3]);

        $this->practiceSubmission($student, 'python', Submission::STATUS_ACCEPTED, $solved);
        $this->practiceSubmission($student, 'python', Submission::STATUS_WRONG_ANSWER, $attempted);
        $this->practiceSubmission($other, 'python', Submission::STATUS_ACCEPTED, $attempted); // someone else's solve must not leak in

        $rows = collect($this->actingAs($student)->getJson('/api/company-prep/map-co')->assertOk()->json('recommended_problems'))->keyBy('problem_slug');

        $this->assertSame(['title' => $solved->title, 'difficulty' => 'easy', 'available' => true, 'solved' => true], [
            'title' => $rows[$solved->slug]['title'], 'difficulty' => $rows[$solved->slug]['difficulty'], 'available' => $rows[$solved->slug]['available'], 'solved' => $rows[$solved->slug]['solved'],
        ]);
        $this->assertTrue($rows[$attempted->slug]['available']);
        $this->assertFalse($rows[$attempted->slug]['solved'], 'a wrong answer, or a different student accepted answer, is not "solved"');
        $this->assertFalse($rows['not-in-the-catalogue']['available']);
        $this->assertFalse($rows['not-in-the-catalogue']['solved']);
        $this->assertNull($rows['not-in-the-catalogue']['title']);
    }

    public function test_user_can_fetch_company_pyq_pack_by_slug(): void
    {
        $student = User::create([
            'name' => 'Alex Chen',
            'email' => 'alex@example.com',
            'password' => bcrypt('password'),
            'role' => User::ROLE_USER,
        ]);

        $response = $this->actingAs($student)->getJson('/api/company-prep/accenture');

        $response->assertOk();
        $response->assertJsonStructure([
            'company' => ['id', 'name', 'slug', 'logo', 'industry', 'hiring_process'],
            'prep_questions' => [
                '*' => ['id', 'asked_year', 'category', 'round_name', 'question', 'answer_notes'],
            ],
            'recommended_problems',
        ]);

        $data = $response->json();
        $this->assertSame('Accenture', $data['company']['name']);
        $this->assertGreaterThanOrEqual(40, count($data['prep_questions']));
        $this->assertTrue($data['practice_suite']['interactive_enabled']);
        $this->assertFalse($data['practice_suite']['dual_camera_required']);

        $codingPyqs = collect($data['prep_questions'])->where('category', 'Coding');
        $this->assertCount(10, $codingPyqs);
        foreach ($codingPyqs as $cq) {
            $this->assertNotNull($cq['problem_slug']);
            $this->assertTrue($cq['problem']['available']);
            $this->assertGreaterThanOrEqual(6, $cq['problem']['total_cases']);
        }
    }

    public function test_student_can_record_pyq_practice_attempts_inline_and_in_proctored_sitting_without_dual_phone(): void
    {
        $student = User::create([
            'name' => 'Alex Chen',
            'email' => 'alex@example.com',
            'password' => bcrypt('password'),
            'role' => User::ROLE_USER,
        ]);

        $accenture = Company::where('slug', 'accenture')->firstOrFail();
        $techQuestion = $accenture->prepQuestions()
            ->where('round_name', 'Cognitive & Technical Assessment')
            ->where('category', 'Technical')
            ->firstOrFail();

        // 1. Inline practice attempt persists on reload
        $this->actingAs($student)
            ->postJson("/api/company-prep/accenture/questions/{$techQuestion->id}/attempt", [
                'mode' => 'inline',
                'selected_option' => 'C',
                'is_correct' => true,
            ])
            ->assertOk()
            ->assertJsonPath('attempt.selected_option', 'C')
            ->assertJsonPath('attempt.is_correct', true);

        // 2. Proctored mode without a consented sitting is rejected
        $this->actingAs($student)
            ->postJson("/api/company-prep/accenture/questions/{$techQuestion->id}/attempt", [
                'mode' => 'proctored',
                'selected_option' => 'C',
                'is_correct' => true,
            ])
            ->assertStatus(428);

        // 3. Open a company_pyq study sitting (no dual-phone required) and consent
        $sittingRes = $this->actingAs($student)
            ->postJson('/api/me/sittings', ['kind' => 'company_pyq', 'subject' => 'accenture'])
            ->assertCreated();
        $sittingId = $sittingRes->json('sitting.id');

        $this->actingAs($student)
            ->postJson("/api/me/sittings/{$sittingId}/proctoring/start", [])
            ->assertOk();

        $this->actingAs($student)
            ->postJson("/api/company-prep/accenture/practice-session/submit", [
                'mode' => 'proctored',
                'sitting_id' => $sittingId,
                'complete_sitting' => true,
                'attempts' => [
                    [
                        'question_id' => $techQuestion->id,
                        'selected_option' => 'C',
                        'is_correct' => true,
                    ],
                ],
            ])
            ->assertOk()
            ->assertJsonPath('attempts.0.mode', 'proctored');

        $detail = $this->actingAs($student)->getJson('/api/company-prep/accenture')->assertOk();
        $saved = collect($detail->json('prep_questions'))->firstWhere('id', $techQuestion->id);
        $this->assertSame('C', $saved['user_attempt']['selected_option']);
        $this->assertTrue($saved['user_attempt']['is_correct']);
    }

    public function test_all_remaining_eight_companies_have_interactive_practice_and_linked_coding_pyqs(): void
    {
        $student = User::create([
            'name' => 'Priya Sharma',
            'email' => 'priya@example.com',
            'password' => bcrypt('password'),
            'role' => User::ROLE_USER,
        ]);

        $slugs = [
            'capgemini',
            'cognizant',
            'hcltech',
            'infosys',
            'ltimindtree',
            'tcs-digital',
            'tech-mahindra',
            'wipro',
        ];

        foreach ($slugs as $slug) {
            $res = $this->actingAs($student)->getJson("/api/company-prep/{$slug}")->assertOk();
            $data = $res->json();

            $this->assertTrue($data['practice_suite']['interactive_enabled'], "Interactive disabled for {$slug}");
            $this->assertFalse($data['practice_suite']['dual_camera_required'], "Dual cam unexpectedly required for {$slug}");

            $codingPyqs = collect($data['prep_questions'])->where('category', 'Coding');
            $this->assertCount(10, $codingPyqs, "Expected 10 coding PYQs for {$slug}");

            foreach ($codingPyqs as $cq) {
                $this->assertNotNull($cq['problem_slug'], "Missing problem_slug in {$slug}");
                $this->assertTrue($cq['problem']['available'], "Unavailable problem {$cq['problem_slug']} in {$slug}");
                $this->assertGreaterThanOrEqual(3, $cq['problem']['total_cases']);
            }
        }
    }
}

