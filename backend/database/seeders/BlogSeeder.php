<?php

namespace Database\Seeders;

use App\Models\BlogCategory;
use App\Models\BlogPost;
use App\Models\User;
use Illuminate\Database\Seeder;

class BlogSeeder extends Seeder
{
    public function run(): void
    {
        $author = User::where('role', User::ROLE_ADMIN_MARKETING)->first()
            ?? User::where('role', User::ROLE_SUPERADMIN)->first();
        $approver = User::where('role', User::ROLE_SUPERADMIN)->first() ?? $author;

        $categories = [
            [
                'slug' => 'campus-placements',
                'name' => 'Campus Placements',
                'description' => 'Placement cell strategies, hiring readiness benchmarks, and campus drive playbooks for engineering colleges.',
                'color' => 'indigo',
                'display_order' => 1,
            ],
            [
                'slug' => 'dsa-coding-prep',
                'name' => 'DSA & Coding Prep',
                'description' => 'Structured problem-solving patterns, timed contest tactics, and compiler-verified coding guides.',
                'color' => 'cyan',
                'display_order' => 2,
            ],
            [
                'slug' => 'core-engineering',
                'name' => 'Core Engineering',
                'description' => 'Technical interview prep for ECE, EEE, Mechanical, and Civil engineers targeting PSU and core R&D roles.',
                'color' => 'emerald',
                'display_order' => 3,
            ],
            [
                'slug' => 'ai-interviews',
                'name' => 'AI & Voice Interviews',
                'description' => 'How structured voice screening, soft-skills evaluation, and verified portfolios accelerate shortlisting.',
                'color' => 'violet',
                'display_order' => 4,
            ],
            [
                'slug' => 'tpo-playbooks',
                'name' => 'TPO Playbooks',
                'description' => 'Operational guides for Training & Placement Officers running proctored drives and branch-wide tracking.',
                'color' => 'amber',
                'display_order' => 5,
            ],
        ];

        $categoryMap = [];
        foreach ($categories as $cat) {
            $categoryMap[$cat['slug']] = BlogCategory::updateOrCreate(
                ['slug' => $cat['slug']],
                [
                    'name' => $cat['name'],
                    'description' => $cat['description'],
                    'color' => $cat['color'],
                    'display_order' => $cat['display_order'],
                    'is_active' => true,
                ]
            );
        }

        $posts = [
            [
                'slug' => 'campus-placement-readiness-blueprint-2026',
                'category_slug' => 'campus-placements',
                'title' => 'The 12-Week Campus Placement Readiness Blueprint for Final-Year Engineers',
                'excerpt' => 'A practical week-by-week plan combining timed coding rounds, core fundamentals, mock interviews, and project verification so students clear Day-1 shortlists.',
                'cover_image_url' => '/images/blog/placement-readiness-blueprint-2026.png',
                'cover_alt' => '12-week campus placement readiness roadmap illustration',
                'is_featured' => false,
                'cta_type' => 'practice',
                'tags' => ['Campus Placements', 'Placement Prep', 'Readiness Score', 'Final Year'],
                'seo_title' => '12-Week Campus Placement Readiness Blueprint for Engineers | AptRun Blog',
                'seo_description' => 'Follow a structured 12-week engineering placement preparation plan covering DSA, aptitude, core subjects, and AI voice interview practice.',
                'seo_keywords' => 'campus placement preparation, engineering placement roadmap, placement readiness score, aptrun',
                'published_days_ago' => 6,
                'content' => <<<'MD'
## Why Most Students Miss Day-1 Shortlists

Every placement season follows a predictable pattern: students spend months reading theory passively, then face strict **timed online assessments (OAs)** where one edge case or slow debugging cycle costs the shortlist.

High-readiness cohorts don't memorize 500 random questions—they train under realistic **execution, speed, and communication constraints**.

## Phase 1 (Weeks 1–4): Build Execution Consistency

Before touching advanced dynamic programming or system design, lock down speed and zero-error syntax on foundational patterns:

- **Arrays, Two Pointers & Sliding Window**: Practice parsing constraints first (`N <= 10^5` means $O(N \log N)$ or better).
- **Hashing & Prefix Sums**: Eliminate nested $O(N^2)$ brute force bottlenecks early.
- **Aptitude & Reasoning Sprint**: Spend 25 minutes daily on quantitative speed drills—many recruiters eliminate 60% of applicants in Round 1 before a single coding question is evaluated.

```python
# Pattern check: Sliding Window with O(1) amortized updates
def max_window_sum(nums: list[int], k: int) -> int:
    window = sum(nums[:k])
    best = window
    for right in range(k, len(nums)):
        window += nums[right] - nums[right - k]
        if window > best:
            best = window
    return best
```

## Phase 2 (Weeks 5–8): Branch Depth & Real Project Evidence

Recruiters increasingly look beyond boilerplate clone repositories:

1. **Software Tracks**: Focus on Trees, Graphs, Binary Search on Answer, and real Project Lab builds where every API decision can be defended in a live round.
2. **Core Branches (ECE / EEE / Mechanical / Civil)**: Allocate equal weight to branch-specific circuit/thermo/structural fundamentals alongside aptitude and coding basics.

## Phase 3 (Weeks 9–12): Simulated Proctored Rounds & Voice Screening

Once problem accuracy stabilizes above 75%, switch to **mock interviews and timed weekly contests**:

- Speak through brute force → complexity tradeoff → optimal code cleanly out loud.
- Treat every mock session like an actual Day-1 panel: clean webcam framing, structured STAR behavioral answers, and concise explanations of trade-offs.

When practice consistency, contest ratings, core assessments, and verified mock interviews converge in one measurable **Readiness Score**, both students and Training & Placement Officers know weeks in advance who is ready for top recruiters.
MD,
            ],
            [
                'slug' => 'how-tpos-run-zero-cheating-campus-drives',
                'category_slug' => 'tpo-playbooks',
                'title' => 'How TPOs Run Integrity-First Campus Assessments Without Friction',
                'excerpt' => 'Practical guidelines for configuring exam network policies, voice verification, and department-wise readiness tracking during mass campus hiring drives.',
                'cover_image_url' => '/images/blog/tpo-campus-drives-2026.png',
                'cover_alt' => 'Integrity-first proctored campus assessments and campus network security shield',
                'is_featured' => false,
                'cta_type' => 'colleges',
                'tags' => ['TPO Playbook', 'Proctoring', 'Campus Drives', 'Integrity'],
                'seo_title' => 'How TPOs Run Integrity-First Campus Assessments | AptRun',
                'seo_description' => 'Learn how Training & Placement Officers enforce campus Wi-Fi exam policies, detect tab switching, and deliver verified shortlists to hiring partners.',
                'seo_keywords' => 'TPO assessment platform, proctored college coding test, campus placement software, aptrun',
                'published_days_ago' => 4,
                'content' => <<<'MD'
## Trust Is the Currency of Every Campus Placement Cell

When a hiring partner doubts the authenticity of an online screening round, **every deserving student in that college pays the price** through fewer return visits next year.

Training & Placement Officers (TPOs) need strict integrity controls that run smoothly across 500+ concurrent lab machines without blocking legitimate test takers.

## Three Controls That Protect Drive Credibility

### 1. Campus Network Policies (IP / CIDR Enforcement)
For on-campus proctored drives, bind test starts to your lab subnet CIDR rules while allowing individual TPO-approved exceptions only when verified.

### 2. Multi-Signal Session Proctoring
Single-signal timers are easy to bypass. Combining tab-focus detection, fullscreen enforcement, copy/paste telemetry, and periodic voice checks surfaces real anomalies without false-flagging brief network hiccups.

### 3. Department-Scoped Analytics for Actionable Intervention
Rather than reacting *after* a recruiter rejects the batch, top placement cells review **branch-wise readiness gaps** 45 days before drive season:

- Identify branches strong in domain concepts yet lagging in timed coding or communication.
- Schedule targeted revision contests and Soft Skills assessments per department.
- Export clean, verified candidate dossiers to hiring partners in one click.
MD,
            ],
            [
                'slug' => 'core-engineering-interview-strategy-ece-eee-mech-civil',
                'category_slug' => 'core-engineering',
                'title' => 'Core Engineering Placements: Balancing Branch Fundamentals with Coding Basics',
                'excerpt' => 'Why ECE, EEE, Mechanical, and Civil students stand out when their readiness profile reflects both domain mastery and foundational problem-solving.',
                'cover_image_url' => '/images/blog/core-engineering-prep-2026.png',
                'cover_alt' => 'Core engineering circuits, mechanical geometry, and software bridge illustration',
                'is_featured' => false,
                'cta_type' => 'practice',
                'tags' => ['Core Prep', 'ECE', 'EEE', 'Mechanical', 'Civil'],
                'seo_title' => 'Core Engineering Placement Prep Guide (ECE, EEE, Mech, Civil) | AptRun',
                'seo_description' => 'Discover how ECE, EEE, Mechanical, and Civil engineering students balance core domain prep with aptitude and coding for core & hybrid placements.',
                'seo_keywords' => 'core engineering placement preparation, ece core interview questions, mechanical placement prep',
                'published_days_ago' => 2,
                'content' => <<<'MD'
## One-Size-Fits-All Coding Metrics Fail Core Branches

A common frustration across non-CS departments is being measured solely against software-only benchmarks. When an **Electronics or Mechanical** student prepares for Bosch, Tata Motors, L&T, or semiconductor roles, 70% of their technical round tests **domain physics, circuit analysis, machines, thermodynamics, or structural mechanics**.

## The Balanced Preparation Matrix

| Track Focus | Recommended Split | Primary Goal |
| :--- | :--- | :--- |
| **Core R&D / PSU Track** | 65% Core Domain · 20% Aptitude · 15% Basic Scripting | High accuracy on branch numericals & practical lab reasoning |
| **Hybrid / Embedded / IoT** | 45% Core Domain · 40% C/Embedded DSA · 15% Interview Comm | Pointer/register fluency plus hardware debugging clarity |
| **IT Switch Track** | 65% DSA & Projects · 20% CS Core · 15% Voice Mock Prep | Timed OA speed and structured OOP/DBMS explanations |

## How to Audit Your Own Readiness

1. Complete timed **Core Prep** modules across your department syllabus first so fundamentals don't decay.
2. Practice explaining circuit schematics, tolerances, or failure modes concisely in a **Voice AI Mock Interview**—recruiters consistently note that strong technical students lose offers due to unclear verbal reasoning.
3. Keep at least two documented, hands-on engineering projects ready with measurable test results.
MD,
            ],
            [
                'slug' => 'inside-mellow-vault-verified-talent-shortlisting',
                'category_slug' => 'ai-interviews',
                'title' => 'Inside Mellow Vault: Turning Verified Practice & AI Interviews Into Hiring Shortlists',
                'excerpt' => 'Static PDFs tell recruiters very little. Here is how verified coding telemetry, voice interviews, and project execution create high-signal hiring shortlists.',
                'cover_image_url' => '/images/blog/mellow-vault-shortlist-2026.png',
                'cover_alt' => 'Mellow Vault verified engineer hiring shortlist cards illustration',
                'is_featured' => false,
                'cta_type' => 'vault',
                'tags' => ['Mellow Vault', 'AI Interviews', 'Hiring Partners', 'Shortlisting'],
                'seo_title' => 'Inside Mellow Vault: Verified Campus Hiring Shortlists | AptRun',
                'seo_description' => 'See how AptRun connects consistent coding performance, proctored assessments, and AI voice interviews into verified Mellow Vault hiring profiles.',
                'seo_keywords' => 'mellow vault, verified coding profile, ai voice screening interviews, campus hiring',
                'published_days_ago' => 1,
                'content' => <<<'MD'
## Beyond Keyword-Stuffed Resumes

Hiring teams screening 1,000 fresh graduate applications face the same bottleneck: resumes look identical on paper, forcing companies to run expensive redundant screening rounds.

## What Makes a Profile "Vault Ready"

Instead of relying on self-reported bullet points, verified readiness combines **four auditable signals**:

1. **Consistent Problem Execution**: Real accepted submissions across difficulty tiers over time—not a single weekend spike.
2. **Proctored Contest & Assessment Integrity**: Clean verification scores under timed test conditions.
3. **Structured Voice & Communication Screen**: Clarity of explanation during technical follow-up probing.
4. **Applied Project Delivery**: Working code and milestone execution reviewed inside Project Lab.

Once a student crosses the readiness threshold and opts in, recruiters reviewing candidates spend time interviewing **pre-verified talent** instead of filtering noisy spreadsheets.
MD,
            ],
            [
                'slug' => 'gcc-ai-fluency-engineering-campus-placements-2026',
                'category_slug' => 'campus-placements',
                'title' => 'GCCs, AI Fluency, and the New Reality of Engineering Campus Placements in 2026',
                'excerpt' => 'Routine IT hiring is shrinking while Global Capability Centres (GCCs) expand specialized campus recruitment by 20–25%. Here is what skills unlock Day-1 shortlists and salary premiums.',
                'cover_image_url' => '/images/blog/gcc-ai-hiring-2026.png',
                'cover_alt' => 'Global Capability Centres and AI-first campus hiring readiness roadmap illustration',
                'is_featured' => true,
                'cta_type' => 'practice',
                'tags' => ['Campus Placements', 'GCC Hiring', 'AI Fluency', 'Engineering 2026'],
                'seo_title' => 'GCC Hiring & AI Fluency: 2026 Engineering Campus Placement Guide | AptRun',
                'seo_description' => 'Understand how Global Capability Centres (GCCs), Pre-Placement Offers (PPOs), and AI code-validation skills shape engineering campus hiring in India in 2026.',
                'seo_keywords' => 'engineering campus placement trends 2026, gcc fresher hiring india, ai fluency placement skills, aptrun',
                'published_days_ago' => 0,
                'content' => <<<'MD'
## The Structural Shift in Indian Campus Hiring

The days when memorizing basic syntax and clearing a simple multiple-choice aptitude paper guaranteed an IT offer are over. As automated code assistants absorb boilerplate scripting and manual QA tasks, traditional mass intake at engineering campuses has tightened by 10–20%, while **skill-selective hiring** is accelerating rapidly.

At the same time, **Global Capability Centres (GCCs)** operating across Bengaluru, Hyderabad, Pune, and NCR have stepped in as primary early-career talent engines—expanding fresher hiring for specialized cloud, data engineering, cybersecurity, and applied AI roles by **20–25% year-over-year**.

## What Recruiters Actually Filter For in 2026

| Hiring Signal | Old Placement Model | 2026 Skill-First Hiring |
| :--- | :--- | :--- |
| **Coding Proficiency** | Memorized boilerplate loops & textbook sorting | Debugging unfamiliar codebases & validating edge cases under time pressure |
| **Project Portfolios** | Clone todo apps or static college mini-projects | Deployed systems with real architecture decisions, clean APIs & test coverage |
| **Conversion Channel** | One-shot final-year Day-1 campus drives | Internship-to-Offer (**PPO**) pipelines and verified hackathon shortlists |
| **Branch Eligibility** | Strict CS/IT cutoff filters | Non-CS (**ECE, EEE, Mechanical**) graduates trained in embedded, automation & applied data |

## 3 Practical Moves Students Should Make This Semester

### 1. Trade Syntax Memorization for Debugging & AI Fluency
Knowing Python or C++ syntax alone no longer differentiates applicants. Hiring managers evaluate whether you can **audit code correctness, diagnose time-complexity bottlenecks, handle constraints (`N <= 10^5`), and defend architectural trade-offs** without relying blindly on generated snippets.

### 2. Build One Production-Grade Project You Can Defend End-to-End
Automated resume parsers and AI interview screeners heavily discount generic CRUD clones. Build at least one substantial system (such as a caching-backed API, RAG search pipeline, or real-time telemetry dashboard) where you can explain schema design, indexing choices, failure recovery, and latency numbers cleanly.

### 3. Pair Core Domain Depth with Problem-Solving Consistency
For **ECE, EEE, Mechanical, and Civil** students, combining core subject mastery with timed coding and structured communication opens cross-industry engineering roles across semiconductor, EV automation, manufacturing, and GCC R&D centres—avoiding complete dependence on shrinking service-sector batches.

Start building verifiable daily proof inside **AptRun Practice Arena & Project Lab**, track your live **Readiness Score**, and enter every drive with auditable metrics rather than guesswork.
MD,
            ],
            [
                'slug' => 'tcs-nqt-infosys-dse-sp-dsa-patterns-fast-io-2026',
                'category_slug' => 'dsa-coding-prep',
                'title' => 'Cracking TCS NQT (Digital & Prime) & Infosys DSE/SP: Most Tested DSA Patterns & Fast I/O Rules',
                'excerpt' => 'Master the highest-frequency campus OA topics—Sliding Window, Hashing, Greedy, DP, and Pseudocode dry-runs—plus avoid silent Time Limit Exceeded failures with Fast I/O.',
                'cover_image_url' => '/images/blog/dsa-oa-patterns-2026.png',
                'cover_alt' => 'Data structures, algorithms, sliding window, and coding assessment visualization',
                'is_featured' => false,
                'cta_type' => 'practice',
                'tags' => ['TCS NQT', 'Infosys DSE', 'DSA Patterns', 'Online Assessment'],
                'seo_title' => 'TCS NQT & Infosys DSE/SP DSA Patterns & Fast I/O Guide | AptRun',
                'seo_description' => 'Targeted DSA patterns, greedy & DP breakdowns, pseudocode tips, and fast standard input templates for TCS NQT Prime and Infosys DSE/SP coding rounds.',
                'seo_keywords' => 'tcs nqt coding questions 2026, infosys dse sp dsa topics, fast io python java cpp campus oa, aptrun',
                'published_days_ago' => 0,
                'content' => <<<'MD'
## Why Strong Students Lose Marks in Campus OAs

Across **TCS NQT (Ninja, Digital, Prime)** and **Infosys (SE, DSE, SP)** assessments, two patterns repeat in every campus drive:

1. Questions have shifted from textbook theory to **scenario-wrapped constraints** where recognizing the core DSA pattern in the first 3 minutes determines whether you finish.
2. Candidates with valid logic still fail hidden test cases because of **slow standard I/O on `10^5` inputs** or trailing whitespace edge cases.

## Top 5 High-Yield DSA Topics Across Digital, Prime & DSE/SP

### 1. Subarrays, Sliding Window & Frequency Maps
Expect variable-length window problems, prefix-sum + hashmap lookups (`subarray sum equals K`), and array rotation variants. Always check whether constraints allow $O(N)$ sliding window instead of $O(N^2)$ nested loops.

### 2. Scenario String Parsing & Anagram / Backspace Logic
Watch for clean character-stack simulation (processing `#` backspaces, balanced brackets), run-length encoding, and sliding-window character counts.

### 3. Modified Binary Search & Custom Multi-Key Sorting
Searching inside rotated sorted arrays, **Binary Search on Answer** (minimum capacity / maximum distance allocation), and greedy comparator sorting appear constantly in Medium-tier questions.

### 4. Greedy Interval Scheduling (Infosys DSE Medium Standard)
Sorting intervals by end time or priority queues to schedule non-overlapping tasks/resources is one of the highest-frequency patterns for Digital & DSE tiers.

### 5. Foundational 1D/2D DP & Graph Traversals (Prime & SP Differentiator)
Coin change / subset sum variations, Longest Common Subsequence (LCS), and BFS/DFS shortest path or cycle detection separate **Prime / Specialist Programmer** offers from standard tracks. Even clearing 50–60% of hidden cases on the Hard problem can unlock shortlisting.

## Never Lose to TLE: Fast Input Templates

When hidden test files contain $10^5$ integers, standard `input()` or naive `Scanner` can time out before your algorithm even matters:

```python
import sys

def solve() -> None:
    data = sys.stdin.read().split()
    if not data:
        return
    n = int(data[0])
    arr = [int(x) for x in data[1:n + 1]]

    # Example: O(N) Kadane's Maximum Subarray
    best = cur = arr[0]
    for x in arr[1:]:
        cur = max(x, cur + x)
        best = max(best, cur)
    sys.stdout.write(f"{best}\n")

if __name__ == "__main__":
    solve()
```

```cpp
#include <bits/stdc++.h>
using namespace std;

int main() {
    ios::sync_with_stdio(false);
    cin.tie(nullptr);
    // Your fast O(N) / O(N log N) solution here
    return 0;
}
```

## Don't Skip Pseudocode, OOPs & SQL

Infosys and product OA rounds frequently pair coding problems with **pseudocode trace questions** (testing recursion trees, variable scope, and bitwise precedence) and follow-up technical interviews heavy on **OOP pillars** and **SQL joins/aggregations**.

Practice all of these patterns inside timed **AptRun Weekly Contests** so constraint parsing and fast I/O become muscle memory before your placement drive begins.
MD,
            ],
            [
                'slug' => 'ai-voice-screening-live-technical-interviews-2026',
                'category_slug' => 'ai-interviews',
                'title' => 'How AI Voice Screening & Live Debugging Changed First-Round Technical Interviews in 2026',
                'excerpt' => 'Over 85% of enterprise recruitment pipelines now use AI-assisted screening. Learn how conversational voice rounds evaluate clarity, project depth, and live code debugging.',
                'cover_image_url' => '/images/blog/ai-voice-screening-2026.png',
                'cover_alt' => 'AI voice screening waveform connecting to structured technical interview scorecards',
                'is_featured' => false,
                'cta_type' => 'vault',
                'tags' => ['AI Interviews', 'Voice Screening', 'Tier-2/3 Colleges', 'Mellow Vault'],
                'seo_title' => 'AI Voice Screening & Live Debugging Interviews in 2026 | AptRun Blog',
                'seo_description' => 'Discover how conversational AI voice screening and live code debugging work in campus hiring and how engineering students prepare effectively.',
                'seo_keywords' => 'ai voice screening interview india, technical interview debugging 2026, tier 2 engineering campus hiring, aptrun',
                'published_days_ago' => 0,
                'content' => <<<'MD'
## Why First-Round Human Phone Screens Disappeared

When an engineering drive receives **5,000 to 20,000 graduate applications**, running manual 20-minute phone screens across Tier-1, Tier-2, and Tier-3 campuses creates an impossible bottleneck.

Industry recruitment benchmarks show **roughly 85%+ of enterprise HR pipelines now incorporate AI automation**—and conversational **AI voice & live debugging interviews** have rapidly replaced static MCQ filters in Round 1.

## What Modern AI Screening Actually Evaluates

Contrary to student myths, modern campus voice screeners built for India are **not accent tests**. Instead, structured rubrics score four concrete signals:

1. **Logical Answer Structure**: Explaining your architecture or debugging decision cleanly step-by-step (situation → technical decision → measured outcome).
2. **Real Ownership of Resume Projects**: Follow-up probing asks *why* you chose Redis vs database caching, how a race condition was avoided, or what failed during testing. Memorized one-line descriptions break immediately under follow-up questions.
3. **Live Code Reading & Bug Diagnosis**: Rather than writing a textbook sort from scratch, panels increasingly hand candidates a broken snippet and ask them to **spot edge-case bugs, explain time complexity, and fix defects cleanly**.
4. **Concise Verbal Clarity**: Avoiding meandering 3-minute answers in favor of crisp 45–90 second explanations.

## Why This Is Good News for Tier-2 and Tier-3 Engineers

In traditional campus recruiting, companies shortlisted primarily by college brand or rigid GPA bands before even speaking to candidates. Automated voice + verified coding assessments create an **objective, skill-first doorway**: a high-performing student at a regional engineering college receives the exact same structured evaluation rubric as any Tier-1 applicant.

## A 4-Step Preparation Checklist Before Your Next Screening

- **Record & Audit Your Project Pitch**: Practice explaining your strongest project in 60 seconds, then answer three *"Why didn't you use X instead?"* trade-off questions out loud.
- **Train on Unseen Buggy Code**: Spend 20 minutes daily reading and debugging someone else's code instead of only writing greenfield solutions.
- **Practice Timed AI Voice Mocks**: Simulate real follow-up pressure using **AptRun AI Mock Interviews** before sitting for live hiring drives.
- **Keep Proof Auditable**: Verified coding consistency, proctored assessments, and voice screening scores combine inside **Mellow Vault**, letting hiring partners discover pre-vetted candidates directly.
MD,
            ],
        ];

        foreach ($posts as $postData) {
            $category = $categoryMap[$postData['category_slug']];
            BlogPost::updateOrCreate(
                ['slug' => $postData['slug']],
                [
                    'category_id' => $category->id,
                    'author_id' => $author?->id,
                    'approved_by' => $approver?->id,
                    'title' => $postData['title'],
                    'excerpt' => $postData['excerpt'],
                    'content' => $postData['content'],
                    'cover_image_url' => $postData['cover_image_url'] ?? null,
                    'cover_alt' => $postData['cover_alt'] ?? null,
                    'status' => BlogPost::STATUS_PUBLISHED,
                    'is_featured' => $postData['is_featured'],
                    'tags' => $postData['tags'],
                    'seo_title' => $postData['seo_title'],
                    'seo_description' => $postData['seo_description'],
                    'seo_keywords' => $postData['seo_keywords'],
                    'cta_type' => $postData['cta_type'],
                    'reading_time_minutes' => BlogPost::estimateReadingTimeMinutes($postData['content']),
                    'published_at' => now()->subDays($postData['published_days_ago']),
                ]
            );
        }
    }
}
