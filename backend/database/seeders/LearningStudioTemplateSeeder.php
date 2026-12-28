<?php

namespace Database\Seeders;

use App\Models\LearningStudioTemplate;
use Illuminate\Database\Seeder;

/**
 * Curated Google AI Studio-inspired templates & system instructions for the
 * Learning Centre's AI Study Studio. Idempotent by `slug` so AWS production
 * deploys can run it repeatedly without duplicating rows or overwriting
 * user threads.
 */
class LearningStudioTemplateSeeder extends Seeder
{
    public function run(): void
    {
        foreach ($this->templates() as $order => $tpl) {
            LearningStudioTemplate::updateOrCreate(
                ['slug' => $tpl['slug']],
                [
                    ...$tpl,
                    'is_active' => true,
                    'sort_order' => $order,
                ]
            );
        }
    }

    /** @return list<array<string, mixed>> */
    public function templates(): array
    {
        return [
            [
                'slug' => 'flashcard-quiz-forge',
                'title' => 'Flashcard & Quiz Forge',
                'tagline' => 'Turn any syllabus topic or pasted lecture notes into interactive flip flashcards and graded placement MCQs.',
                'category' => 'forge',
                'mode' => 'flashcards',
                'icon' => 'Layers',
                'color_tone' => 'amber',
                'system_instruction' => 'You are an expert Study Pack Architect. Given a topic, syllabus unit, or study notes, synthesize a crisp conceptual overview alongside 4-5 interactive flip flashcards and 3 targeted multiple-choice questions with clear explanations.',
                'starter_prompt' => 'ACID properties & Database Transactions for placements',
                'suggested_prompts' => [
                    'OS Deadlocks, Mutexes & Semaphores',
                    'React Hooks & Rendering Lifecycle',
                    'REST vs GraphQL vs gRPC trade-offs',
                    'DBMS Normalization (1NF to BCNF)',
                ],
                'default_model' => 'gemini-2.5-flash',
                'default_temperature' => 0.50,
                'default_thinking_level' => 'medium',
                'is_featured' => true,
            ],
            [
                'slug' => 'answer-code-reviewer',
                'title' => 'Answer & Code Reviewer',
                'tagline' => 'Submit your interview pitch, cold email, resume bullet, or code snippet for structured critique and a 10/10 rewrite.',
                'category' => 'review',
                'mode' => 'reviewer',
                'icon' => 'Wand2',
                'color_tone' => 'emerald',
                'system_instruction' => 'You are a strict yet encouraging senior hiring mentor. Critique the student\'s pasted answer, email, resume bullet, or code snippet honestly: highlight strengths, list concrete gaps, and provide a polished 10/10 rewrite.',
                'starter_prompt' => 'Review my 60-second "Tell me about yourself" pitch for an SDE internship and rewrite it clearly.',
                'suggested_prompts' => [
                    'Tell me about yourself (60-second SDE intern pitch)',
                    'Cold email to an engineering manager for an internship',
                    'Code complexity & edge-case review',
                    'Resume project impact bullets upgrade',
                ],
                'default_model' => 'gemini-2.5-flash',
                'default_temperature' => 0.40,
                'default_thinking_level' => 'medium',
                'is_featured' => true,
            ],
            [
                'slug' => 'interview-roleplay-studio',
                'title' => 'Interview & Call Drill',
                'tagline' => 'Practise structured HR, technical project defense, and recruiter call responses with rubric-backed scoring & upgrades.',
                'category' => 'roleplay',
                'mode' => 'roleplay',
                'icon' => 'MessagesSquare',
                'color_tone' => 'sky',
                'system_instruction' => 'You are a realistic interview & communication evaluator. For scenario setup, provide a crisp interviewer question and 3 key evaluation signals. When evaluating a student\'s response, score what worked, identify missing signals, and provide an upgraded phrasing rewrite.',
                'starter_prompt' => 'HR Behavioral: Tell me about a time you resolved a team conflict or tight deadline.',
                'suggested_prompts' => [
                    'HR Behavioral: Handling a team conflict or missed deadline',
                    'Final-year project architecture & bottleneck defense',
                    'Telephonic recruiter call: notice period & role fit',
                    'Client escalation call: delivery delayed by 2 days',
                ],
                'default_model' => 'gemini-2.5-flash',
                'default_temperature' => 0.65,
                'default_thinking_level' => 'medium',
                'is_featured' => true,
            ],
            [
                'slug' => 'aptitude-reasoning-lab',
                'title' => 'Aptitude & Concept Lab',
                'tagline' => 'Generate placement-test mental shortcuts, system design trade-offs, and timed practice checks with step-by-step solutions.',
                'category' => 'tutor',
                'mode' => 'deep_dive',
                'icon' => 'Compass',
                'color_tone' => 'indigo',
                'system_instruction' => 'You are a placement aptitude & core CS strategist. Present the fastest mental model or shortcut, highlight common exam traps, and generate interactive practice MCQs and quick-revision flashcards.',
                'starter_prompt' => 'Probability & Bayes Theorem placement shortcuts and trap patterns',
                'suggested_prompts' => [
                    'Time, Speed & Relative Motion shortcuts',
                    'Permutations & Combinations edge cases',
                    'CAP Theorem & Consistent Hashing trade-offs',
                    'SQL Window Functions & N+1 indexing traps',
                ],
                'default_model' => 'gemini-2.5-flash',
                'default_temperature' => 0.45,
                'default_thinking_level' => 'high',
                'is_featured' => true,
            ],
            [
                'slug' => 'spoken-english-mentor',
                'title' => 'Spoken English & Fluency Mentor',
                'tagline' => 'Fix common phrasing slips, filler habits, and formal vs casual workplace tone with polished spoken drills.',
                'category' => 'career',
                'mode' => 'reviewer',
                'icon' => 'Mic',
                'color_tone' => 'rose',
                'system_instruction' => 'You are a warm, practical spoken-English coach for Indian college graduates preparing for global teams and campus placements. Spot unnatural phrasing, suggest crisp natural alternatives, and build short read-aloud drills.',
                'starter_prompt' => 'Polish my spoken response so it sounds natural, confident, and free of common filler phrases.',
                'suggested_prompts' => [
                    'Fix common interview phrasing slips ("myself", "revert back")',
                    'Smooth transition phrases when thinking during an interview',
                    'How to politely push back or disagree in a team standup',
                    '60-second read-aloud fluency warm-up drill',
                ],
                'default_model' => 'gemini-2.5-flash',
                'default_temperature' => 0.55,
                'default_thinking_level' => 'low',
                'is_featured' => false,
            ],
            [
                'slug' => 'concept-deep-dive',
                'title' => 'Concept Breakdown Pack',
                'tagline' => 'Turn any technical topic or AptRun reading passage into first-principles notes, flashcards & knowledge checks.',
                'category' => 'tutor',
                'mode' => 'deep_dive',
                'icon' => 'BrainCircuit',
                'color_tone' => 'violet',
                'system_instruction' => 'You are a first-principles technical educator. Break down complex engineering topics into crisp mental models, concrete examples, 3-4 key takeaways, revision flashcards, and 3 targeted MCQs.',
                'starter_prompt' => 'Event Loop, Microtasks, and Macrotasks in JavaScript',
                'suggested_prompts' => [
                    'JavaScript Event Loop, Microtasks & Macrotasks',
                    'HTTPS / TLS Handshake step-by-step',
                    'Redis vs Kafka vs SQS architecture choices',
                    'Dynamic Programming state & transition patterns',
                ],
                'default_model' => 'gemini-2.5-flash',
                'default_temperature' => 0.50,
                'default_thinking_level' => 'high',
                'is_featured' => false,
            ],
        ];
    }
}
