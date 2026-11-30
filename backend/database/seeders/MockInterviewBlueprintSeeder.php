<?php

namespace Database\Seeders;

use App\Models\MockInterviewBlueprint;
use Illuminate\Database\Seeder;

class MockInterviewBlueprintSeeder extends Seeder
{
    public function run(): void
    {
        $blueprints = [
            [
                'slug' => 'full-stack-sde',
                'title' => 'Full-Stack SDE Campus Mock',
                'description' => 'Balanced round probing frontend state architecture, REST APIs, relational databases, and debugging trade-offs.',
                'role_title' => 'Full-Stack Software Engineer',
                'tech_stack' => ['React', 'Next.js', 'Node.js', 'REST APIs', 'SQL', 'System Design'],
                'difficulty' => 'mixed',
                'categories' => ['technical', 'behavioral'],
                'question_count' => 6,
                'duration_seconds' => 150,
                'discipline' => null,
                'prompt_hint' => 'Evaluate practical engineering trade-offs, state management, database indexing, and production debugging for final-year campus candidates.',
                'sort_order' => 1,
            ],
            [
                'slug' => 'backend-engineering',
                'title' => 'Backend Engineering Mock',
                'description' => 'Deep dive on API concurrency, caching, database query optimization, queues, and fault tolerance.',
                'role_title' => 'Backend Software Engineer',
                'tech_stack' => ['Java', 'Spring Boot', 'Node.js', 'PostgreSQL', 'Redis', 'Microservices'],
                'difficulty' => 'medium',
                'categories' => ['technical'],
                'question_count' => 6,
                'duration_seconds' => 180,
                'discipline' => null,
                'prompt_hint' => 'Focus on transaction isolation, API rate limiting, caching invalidation, and asynchronous job queues.',
                'sort_order' => 2,
            ],
            [
                'slug' => 'cs-core-fundamentals',
                'title' => 'CS Core & DSA Oral Round',
                'description' => 'Covers DBMS normalization, OS scheduling/deadlocks, TCP/HTTP networking, OOP principles, and algorithmic complexity.',
                'role_title' => 'Software Development Engineer (Fresher)',
                'tech_stack' => ['DBMS', 'Operating Systems', 'Computer Networks', 'OOP', 'Data Structures'],
                'difficulty' => 'mixed',
                'categories' => ['technical', 'aptitude'],
                'question_count' => 8,
                'duration_seconds' => 120,
                'discipline' => null,
                'prompt_hint' => 'Mix core computer science fundamentals with concise algorithmic trade-off questions answerable cleanly out loud.',
                'sort_order' => 3,
            ],
            [
                'slug' => 'data-analytics-sql',
                'title' => 'Data Analytics & SQL Mock',
                'description' => 'Tests analytical SQL querying, Python data pipelines, A/B experimentation, and metric debugging.',
                'role_title' => 'Data Analyst',
                'tech_stack' => ['SQL', 'Window Functions', 'Python', 'Pandas', 'Statistics', 'Power BI'],
                'difficulty' => 'medium',
                'categories' => ['technical', 'situational'],
                'question_count' => 6,
                'duration_seconds' => 150,
                'discipline' => null,
                'prompt_hint' => 'Include funnel drop root-cause analysis, SQL aggregation edge cases, and business KPI reasoning.',
                'sort_order' => 4,
            ],
            [
                'slug' => 'cloud-devops',
                'title' => 'Cloud & DevOps Readiness Mock',
                'description' => 'Assesses containerization, CI/CD pipelines, Linux troubleshooting, AWS networking, and incident response.',
                'role_title' => 'DevOps / Cloud Engineer',
                'tech_stack' => ['Docker', 'Kubernetes', 'AWS', 'CI/CD', 'Linux', 'Nginx'],
                'difficulty' => 'medium',
                'categories' => ['technical', 'situational'],
                'question_count' => 6,
                'duration_seconds' => 150,
                'discipline' => null,
                'prompt_hint' => 'Probe zero-downtime deployments, container networking, reverse proxies, and diagnosing production outages.',
                'sort_order' => 5,
            ],
            [
                'slug' => 'pre-placement-hr',
                'title' => 'Pre-Placement HR & Behavioral Round',
                'description' => 'Prepares students for final HR interviews: teamwork conflicts, ownership, failure recovery, and career clarity.',
                'role_title' => 'Graduate Trainee / Campus Hire',
                'tech_stack' => ['STAR Method', 'Communication', 'Ownership', 'Problem Solving'],
                'difficulty' => 'easy',
                'categories' => ['hr', 'behavioral', 'situational'],
                'question_count' => 5,
                'duration_seconds' => 120,
                'discipline' => null,
                'prompt_hint' => 'Focus on authentic project ownership, ethical workplace dilemmas, and genuine motivation without robotic clichés.',
                'sort_order' => 6,
            ],
            [
                'slug' => 'ece-embedded-systems',
                'title' => 'ECE & Embedded Systems Mock',
                'description' => 'Branch-tailored technical interview on digital electronics, microcontrollers, UART/SPI/I2C protocols, and signal integrity.',
                'role_title' => 'Embedded Systems Engineer',
                'tech_stack' => ['Embedded C', 'Microcontrollers', 'UART/SPI/I2C', 'RTOS', 'Digital Logic'],
                'difficulty' => 'medium',
                'categories' => ['technical', 'situational'],
                'question_count' => 6,
                'duration_seconds' => 150,
                'discipline' => 'ece',
                'prompt_hint' => 'Ask practical hardware debugging, interrupt latency, and protocol timing questions suited to spoken answers.',
                'sort_order' => 7,
            ],
            [
                'slug' => 'mechanical-core',
                'title' => 'Mechanical Core Engineering Mock',
                'description' => 'Core mechanical interview evaluating thermodynamics, strength of materials, tolerances, manufacturing, and failure analysis.',
                'role_title' => 'Mechanical Design / Manufacturing Engineer',
                'tech_stack' => ['Thermodynamics', 'Strength of Materials', 'CAD/GD&T', 'Fluid Mechanics', 'Manufacturing'],
                'difficulty' => 'medium',
                'categories' => ['technical', 'situational'],
                'question_count' => 6,
                'duration_seconds' => 150,
                'discipline' => 'mech',
                'prompt_hint' => 'Focus on spoken engineering judgement, material selection, safety factors, and root-cause analysis.',
                'sort_order' => 8,
            ],
        ];

        foreach ($blueprints as $bp) {
            MockInterviewBlueprint::updateOrCreate(
                ['slug' => $bp['slug']],
                $bp + ['is_active' => true]
            );
        }
    }
}
