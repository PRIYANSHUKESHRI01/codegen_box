<?php

namespace Database\Seeders;

use App\Models\MarketingEmailTemplate;
use Illuminate\Database\Seeder;

class MarketingEmailTemplateSeeder extends Seeder
{
    public function run(): void
    {
        $site = rtrim((string) config('brand.site_url', 'https://aptrun.com'), '/');

        $templates = [
            [
                'slug' => 'welcome-direct-nurture',
                'name' => 'Lead Welcome & Practice Path Kickoff',
                'category' => MarketingEmailTemplate::CATEGORY_NURTURE,
                'subject' => '{{first_name}}, your AI mock interview & coding track is ready on AptRun',
                'preview_text' => 'Start with a timed coding sprint + live AI voice interview feedback in 15 minutes.',
                'cta_label' => 'Start Practice Sprint',
                'cta_url' => "{$site}/dashboard",
                'body_html' => '<p>Hi {{first_name}},</p><p>Thanks for joining <strong>AptRun</strong>. Most engineers improve placement readiness fastest by pairing two daily problem sets with one realistic AI voice interview.</p><p>Here is your recommended 3-step launchpad:</p><ul><li>Solve 2 timed DSA / core domain challenges in your track.</li><li>Run a 12-minute AI voice mock interview with rubric scoring.</li><li>Unlock your readiness profile toward <a href="'.$site.'/vault">Mellow Vault hiring discovery</a>.</li></ul><p>Reply anytime if you would like help picking the right prep plan.</p>',
                'is_system' => true,
            ],
            [
                'slug' => 'vault-readiness-invite',
                'name' => 'Unlock Your AptRun Vault Readiness Score',
                'category' => MarketingEmailTemplate::CATEGORY_PRODUCT_LAUNCH,
                'subject' => 'Get verified for hiring teams via Mellow Vault, {{first_name}}',
                'preview_text' => 'Complete your Vault AI interview and coding benchmark to enter recruiter shortlists.',
                'cta_label' => 'Explore AptRun Vault',
                'cta_url' => "{$site}/vault",
                'body_html' => '<p>Hi {{first_name}},</p><p>Companies hiring on <strong>Mellow Vault</strong> shortlist candidates based on verified problem solving and live AI technical interview performance rather than keywords on a resume.</p><p>Boost your Vault eligibility this week:</p><ul><li>Maintain your weekly contest consistency on <a href="'.$site.'/dashboard/contests">AptRun Arena</a>.</li><li>Complete a domain AI mock round for structured communication &amp; depth feedback.</li></ul>',
                'is_system' => true,
            ],
            [
                'slug' => 'campus-tpo-demo',
                'name' => 'Campus Placement Automation & TPO Demo',
                'category' => MarketingEmailTemplate::CATEGORY_CAMPUS_OUTREACH,
                'subject' => 'Automate campus drives, proctoring & AI mock interviews at your institution',
                'preview_text' => 'See how partner colleges run coding + AI interviews + branch readiness reports in one workspace.',
                'cta_label' => 'Book a 15-Min Walkthrough',
                'cta_url' => "{$site}/colleges",
                'body_html' => '<p>Hello {{first_name}},</p><p>Running placement season across thousands of students shouldn&apos;t require stitched spreadsheets and offline forms.</p><p>With <strong>AptRun Campus Suite</strong>, Placement Officers get:</p><ul><li>Auto-proctored coding, aptitude &amp; core engineering assessments with <a href="'.$site.'/colleges">desktop integrity monitoring</a>.</li><li>AI voice mock interview rounds customized by branch &amp; tech stack.</li><li>Recruiter shortlisting and section-wise readiness analytics in one click.</li></ul>',
                'is_system' => true,
            ],
            [
                'slug' => 'recruiter-vault-pitch',
                'name' => 'Hire Pre-Vetted Campus Engineers Faster',
                'category' => MarketingEmailTemplate::CATEGORY_RECRUITER_PITCH,
                'subject' => 'Skip 500 unverified resumes — hire pre-tested campus talent on AptRun',
                'preview_text' => 'Compare live code submissions, AI technical interview scores, and proctoring trust ratings.',
                'cta_label' => 'View Hiring Solutions',
                'cta_url' => "{$site}/recruiters",
                'body_html' => '<p>Hi {{first_name}},</p><p>Screening hundreds of early-career applicants slows down engineering teams. Every candidate on <strong>AptRun &amp; Mellow Vault</strong> carries verified sandbox code execution history and structured AI interview evaluation.</p><p>Launch a targeted hiring drive or browse Vault-ready profiles on <a href="'.$site.'/recruiters">AptRun for Recruiters</a>.</p>',
                'is_system' => true,
            ],
            [
                'slug' => 'weekly-contest-digest',
                'name' => 'Weekend Contest & Leaderboard Rewards Digest',
                'category' => MarketingEmailTemplate::CATEGORY_NEWSLETTER,
                'subject' => 'Compete this weekend on AptRun Arena & climb the leaderboard',
                'preview_text' => 'Fresh DSA, Core Engineering & System Design sprints are open for registration.',
                'cta_label' => 'Join This Week&apos;s Arena',
                'cta_url' => "{$site}/pricing",
                'body_html' => '<p>Hi {{first_name}},</p><p>New weekly challenges and placement-grade mock rounds are live on <strong>AptRun</strong>.</p><p>Benchmark your speed and accuracy against peers nationwide, earn leaderboard rewards, and track real improvement every week on <a href="'.$site.'/students">AptRun Students</a>.</p>',
                'is_system' => true,
            ],
            [
                'slug' => 'winback-inactive-lead',
                'name' => 'Re-Engagement & Practice Streak Win-Back',
                'category' => MarketingEmailTemplate::CATEGORY_WINBACK,
                'subject' => '{{first_name}}, ready for your next mock interview milestone?',
                'preview_text' => 'We upgraded AI interview scoring and added fresh branch-wise prep tracks.',
                'cta_label' => 'Resume Your Track',
                'cta_url' => "{$site}/login",
                'body_html' => '<p>Hi {{first_name}},</p><p>We noticed it has been a little while since your last session on <strong>AptRun</strong>. Since then we shipped stricter, recruiter-grade AI interview scoring, fresh practice sandboxes, and curated study guides.</p><p>Jump back in with one short session today on <a href="'.$site.'/login">your AptRun workspace</a>.</p>',
                'is_system' => true,
            ],
        ];

        foreach ($templates as $template) {
            MarketingEmailTemplate::updateOrCreate(
                ['slug' => $template['slug']],
                $template
            );
        }
    }
}
