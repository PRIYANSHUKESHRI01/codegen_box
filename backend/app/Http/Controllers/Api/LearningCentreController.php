<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\Article;
use App\Models\ArticleRead;
use App\Models\LearningStudioMessage;
use App\Models\LearningStudioThread;
use App\Models\ListeningAttempt;
use App\Models\SpeakingAttempt;
use App\Models\VocabularyAnswer;
use App\Models\VocabularyAttempt;
use App\Models\VocabularyWord;
use App\Models\VocabularyWordProgress;
use App\Services\GeminiModuleCoachService;
use App\Services\ListeningProgressService;
use App\Support\ActivityStreak;
use Illuminate\Http\Request;
use Illuminate\Support\Carbon;
use Illuminate\Support\Collection;
use Illuminate\Support\Facades\Cache;
use Illuminate\Support\Facades\Schema;
use RuntimeException;

/**
 * The Learning Centre hub's header stats + Gemini Personalized Daily Coach.
 */
class LearningCentreController extends Controller
{
    public function overview(Request $request, ListeningProgressService $listeningProgress)
    {
        $userId = $request->user()->id;

        $speaking = SpeakingAttempt::where('user_id', $userId)->whereNotNull('scored_at');
        $listening = ListeningAttempt::where('user_id', $userId);
        $vocabulary = VocabularyAttempt::where('user_id', $userId)->whereNotNull('submitted_at');

        $studioThreadsCount = Schema::hasTable('learning_studio_threads')
            ? LearningStudioThread::where('user_id', $userId)->count()
            : 0;
        $studioMessagesCount = Schema::hasTable('learning_studio_messages')
            ? LearningStudioMessage::whereHas('thread', fn ($q) => $q->where('user_id', $userId))->where('role', 'user')->count()
            : 0;

        $totalSessions = (clone $speaking)->count() + (clone $listening)->count() + (clone $vocabulary)->count() + $studioThreadsCount;
        $bestSpeakingScore = (clone $speaking)->max('overall_score');

        $rawDates = collect()
            ->concat((clone $speaking)->pluck('created_at'))
            ->concat((clone $listening)->pluck('created_at'))
            ->concat((clone $vocabulary)->pluck('submitted_at'))
            ->concat(VocabularyAnswer::where('user_id', $userId)->pluck('created_at'))
            ->when(Schema::hasTable('learning_studio_messages'), fn ($c) => $c->concat(
                LearningStudioMessage::whereHas('thread', fn ($q) => $q->where('user_id', $userId))
                    ->where('role', 'user')
                    ->pluck('created_at')
            ))
            ->filter();

        $activityDates = $rawDates
            ->map(fn ($d) => Carbon::parse($d)->toDateString())
            ->unique()
            ->sortDesc()
            ->values();

        // 7-day activity counts for hub sparkline
        $dayBuckets = [];
        for ($i = 6; $i >= 0; $i--) {
            $dayBuckets[today()->subDays($i)->toDateString()] = 0;
        }
        foreach ($rawDates as $d) {
            $ds = Carbon::parse($d)->toDateString();
            if (isset($dayBuckets[$ds])) {
                $dayBuckets[$ds]++;
            }
        }

        // Words the student has actually learned (spaced-repetition box 4+), not just answers they got right.
        $mastered = VocabularyWordProgress::where('user_id', $userId)->whereNotNull('mastered_at');
        $wordsMasteredTotal = (clone $mastered)->count();
        $wordsMasteredThisWeek = (clone $mastered)->where('mastered_at', '>=', now()->startOfWeek())->count();
        $vocabularyDue = VocabularyWordProgress::where('user_id', $userId)->whereDate('due_on', '<=', today())->count();

        $listeningCounts = $listeningProgress->counts($userId);

        $articlesTotal = Article::where('status', Article::STATUS_PUBLISHED)->count();
        $articlesRead = ArticleRead::where('user_id', $userId)->count();

        return response()->json([
            'total_sessions' => $totalSessions,
            'best_speaking_score' => $bestSpeakingScore !== null ? (int) $bestSpeakingScore : null,
            'day_streak' => $this->computeStreak($activityDates),
            'words_mastered_this_week' => $wordsMasteredThisWeek,
            'words_mastered_total' => $wordsMasteredTotal,
            'vocabulary_words_total' => VocabularyWord::library()->count(),
            'vocabulary_due' => $vocabularyDue,
            'listening_lessons_total' => $listeningCounts['total'],
            'listening_lessons_passed' => $listeningCounts['passed'],
            'studio_threads_count' => $studioThreadsCount,
            'studio_turns_count' => $studioMessagesCount,
            'articles_read_count' => $articlesRead,
            'articles_total_count' => $articlesTotal,
            'recent_activity' => array_values($dayBuckets),
        ]);
    }

    public function coach(Request $request, ListeningProgressService $listeningProgress, GeminiModuleCoachService $coach)
    {
        $userId = $request->user()->id;
        $refresh = $request->boolean('refresh');
        $cacheKey = "learning_centre_coach:v1:{$userId}";

        if ($refresh) {
            Cache::forget($cacheKey);
        }

        if (! $refresh && Cache::has($cacheKey)) {
            return response()->json(['coach' => Cache::get($cacheKey), 'cached' => true]);
        }

        $listeningSummary = $listeningProgress->summary($userId);
        $bestSpeaking = SpeakingAttempt::where('user_id', $userId)->whereNotNull('scored_at')->max('overall_score');
        $speakingCount = SpeakingAttempt::where('user_id', $userId)->whereNotNull('scored_at')->count();
        $dueVocab = VocabularyWordProgress::where('user_id', $userId)->whereDate('due_on', '<=', today())->count();
        $masteredVocab = VocabularyWordProgress::where('user_id', $userId)->whereNotNull('mastered_at')->count();
        $studioCount = Schema::hasTable('learning_studio_threads')
            ? LearningStudioThread::where('user_id', $userId)->count()
            : 0;

        $telemetry = [
            'speaking_attempts' => $speakingCount,
            'best_speaking_score' => $bestSpeaking !== null ? (int) $bestSpeaking : null,
            'listening_passed' => $listeningSummary['lessons_passed'],
            'listening_total' => $listeningSummary['lessons_total'],
            'listening_weakest_skill' => $listeningSummary['weakest_skill']['label'] ?? null,
            'vocabulary_due_today' => $dueVocab,
            'vocabulary_mastered' => $masteredVocab,
            'studio_sessions' => $studioCount,
        ];

        try {
            $brief = $coach->dailyCoach($telemetry);
        } catch (RuntimeException) {
            $brief = $this->fallbackCoach($telemetry);
        }

        Cache::put($cacheKey, $brief, now()->addHours(6));

        return response()->json(['coach' => $brief, 'cached' => false]);
    }

    private function fallbackCoach(array $t): array
    {
        if ($t['vocabulary_due_today'] > 0) {
            return [
                'headline' => "Clear your {$t['vocabulary_due_today']} due words first",
                'focus_module' => 'vocabulary',
                'reason' => 'Reviewing due words before they fade locks them into long-term memory in under 4 minutes.',
                'action_steps' => [
                    'Complete one Vocabulary Sprint to clear today’s review queue.',
                    'Practise one Speaking passage aloud for 60 seconds.',
                    'Generate a 3-question quiz in Study Lab on 1 interview topic.',
                ],
                'encouragement' => 'Consistency beats marathon cramming — ten sharp minutes today moves the needle.',
            ];
        }

        if ($t['listening_weakest_skill']) {
            return [
                'headline' => "Sharpen your {$t['listening_weakest_skill']} ear",
                'focus_module' => 'listening',
                'reason' => "Your listening telemetry highlights {$t['listening_weakest_skill']} as your highest-leverage upgrade.",
                'action_steps' => [
                    'Take your recommended Listening Lab lesson at 1× speed.',
                    'Read the transcript highlights for any missed answer.',
                    'Run an Interview Drill scenario in Study Lab.',
                ],
                'encouragement' => 'Great listeners make sharper interviewers — keep tuning your ear.',
            ];
        }

        return [
            'headline' => 'Build a placement study pack in Study Lab',
            'focus_module' => 'studio',
            'reason' => 'Flashcard drills, timed MCQs, and structured answer critiques build recall twice as fast as passive reading.',
            'action_steps' => [
                'Open Study Lab and forge a Flashcard & Quiz pack for your next interview topic.',
                'Submit your "Tell me about yourself" pitch to the Answer Reviewer.',
                'Record one Speaking Practice passage to benchmark fluency.',
            ],
            'encouragement' => 'Every focused rep brings you closer to interview-ready mastery.',
        ];
    }

    /** See ActivityStreak — spans multiple tables here, so it takes already-collected dates. */
    private function computeStreak(Collection $sortedDescDateStrings): int
    {
        return ActivityStreak::current($sortedDescDateStrings);
    }
}
