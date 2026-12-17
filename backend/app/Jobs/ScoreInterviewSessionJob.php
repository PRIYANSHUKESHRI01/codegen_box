<?php

namespace App\Jobs;

use App\Models\InterviewSession;
use App\Services\GeminiInterviewScoringService;
use App\Services\InterviewTrackAdvancementService;
use App\Services\Interviews\StudyFeedbackService;
use App\Services\Speech\AudioTranscriptionService;
use Illuminate\Bus\Queueable;
use Illuminate\Contracts\Queue\ShouldQueue;
use Illuminate\Foundation\Bus\Dispatchable;
use Illuminate\Queue\InteractsWithQueue;
use Illuminate\Queue\SerializesModels;
use Illuminate\Support\Facades\Log;
use Illuminate\Support\Facades\Schema;
use Throwable;

/**
 * Dispatched the instant a candidate finishes ANY interview (track round or
 * standalone — see InterviewController::answer()) so they see a real score
 * moments later instead of waiting on a human reviewer. Scores the whole
 * session in one batched Gemini call (GeminiInterviewScoringService), writes
 * each response's score/feedback, computes the session's composite, and for
 * a track round auto-advances via InterviewTrackAdvancementService.
 *
 * On any failure (missing key, API error, malformed/partial response) the
 * session is left unscored with `scoring_failed_at` set — GET
 * /interviews/{interview}/result reads that and tells the frontend to stop
 * polling and fall back to "a person will review this" — this job never
 * fabricates a score, same posture as every other Gemini call site in this
 * app. A human can still open ReviewSessionsModal and score/finalize the
 * session manually at any point, scored or not.
 */
class ScoreInterviewSessionJob implements ShouldQueue
{
    use Dispatchable, InteractsWithQueue, Queueable, SerializesModels;

    public int $tries = 2;

    public function __construct(private readonly int $interviewSessionId)
    {
    }

    public function handle(GeminiInterviewScoringService $scoringService, InterviewTrackAdvancementService $advancementService): void
    {
        // Run after an HTTP response, this inherits the request's time limit; the Gemini call alone may legitimately take 30 s.
        @set_time_limit(120);

        $session = InterviewSession::with(['interview.track', 'interview.placementDrive', 'responses.interviewQuestion.questionBank'])
            ->find($this->interviewSessionId);

        // Nothing to do if the session vanished, isn't actually complete, or
        // was already scored (a human beat the job to it, or a retry).
        if ($session === null || $session->status !== InterviewSession::STATUS_COMPLETED || $session->hasScoreAvailable()) {
            return;
        }

        $interview = $session->interview;
        $role = $interview->track?->role_title ?? $interview->placementDrive?->role_title ?? $interview->title;

        // Separate items with captured transcripts from empty ones cleanly without slow audio re-transcription delays
        $emptyTranscriptPlaceholders = [
            '',
            '(no answer captured)',
            '(No answer recorded)',
            '(No audible speech detected)',
            '(Audio response submitted)',
        ];

        $transcriber = app(AudioTranscriptionService::class);
        $resultsByResponseId = collect();
        $itemsToScore = [];
        $interviewMode = ! empty($interview->practice_config['qualification_id'])
            ? 'vault'
            : ($interview->isStudyMode() ? 'study' : ($interview->is_mock ? 'mock' : 'standard'));
        $scoringOptions = ['interview_mode' => $interviewMode];

        $buildItem = static function ($response, string $transcript): array {
            $bank = $response->interviewQuestion->questionBank;

            return [
                'response_id' => $response->id,
                'question_text' => $bank->question_text,
                'category' => $bank->category,
                'difficulty' => $bank->difficulty,
                'notes_for_reviewer' => $bank->notes_for_reviewer,
                'expected_duration_seconds' => $bank->expected_duration_seconds,
                'audio_duration_seconds' => $response->audio_duration_seconds,
                'transcript_text' => $transcript,
            ];
        };

        foreach ($session->responses as $response) {
            $transcript = trim((string) ($response->transcript_text ?? ''));
            $isPlaceholder = in_array(strtolower($transcript), array_map('strtolower', $emptyTranscriptPlaceholders), true);

            // Recover transcript via Gemini Multimodal Audio when browser SpeechRecognition dropped speech but audio was recorded
            if ($isPlaceholder && ! empty($response->audio_path)) {
                try {
                    $questionText = $response->interviewQuestion?->questionBank?->question_text;
                    $recovered = trim($transcriber->transcribeStoragePath($response->audio_path, 'local', $questionText));
                    if ($recovered !== '' && strtolower($recovered) !== '(no audible speech detected)') {
                        $transcript = $recovered;
                        $response->update(['transcript_text' => $recovered]);
                        $isPlaceholder = false;
                    }
                } catch (Throwable $e) {
                    Log::warning('[ScoreInterviewSessionJob] Gemini audio transcription fallback failed', [
                        'response_id' => $response->id,
                        'error' => $e->getMessage(),
                    ]);
                }
            }

            if ($isPlaceholder) {
                $resultsByResponseId->put($response->id, [
                    'response_id' => $response->id,
                    'score' => 0,
                    'feedback' => 'No audible speech or transcript was recorded for this question.',
                ]);
            } else {
                $itemsToScore[$response->id] = $buildItem($response, $transcript);
            }
        }

        if (! empty($itemsToScore)) {
            try {
                $results = $scoringService->score(array_values($itemsToScore), (string) $role, $interview->effectiveDiscipline(), $scoringOptions);
                foreach ($results as $res) {
                    $resultsByResponseId->put($res['response_id'], $res);
                }
            } catch (Throwable $e) {
                Log::warning('[ScoreInterviewSessionJob] primary batch scoring failed, attempting item recovery', [
                    'session_id' => $session->id,
                    'error' => $e->getMessage(),
                ]);
            }
        }

        // Recover any missing individual spoken responses via single-item scoring before deciding whether AI scoring succeeded.
        $unscoredRealResponses = [];
        foreach ($itemsToScore as $responseId => $item) {
            if ($resultsByResponseId->has($responseId)) {
                continue;
            }

            try {
                $single = $scoringService->score([$item], (string) $role, $interview->effectiveDiscipline(), $scoringOptions);
                if (! empty($single)) {
                    $resultsByResponseId->put($responseId, $single[0]);
                    continue;
                }
            } catch (Throwable $e) {
                Log::warning('[ScoreInterviewSessionJob] single item fallback scoring failed', [
                    'response_id' => $responseId,
                    'error' => $e->getMessage(),
                ]);
            }

            $unscoredRealResponses[] = $responseId;
        }

        // Never fabricate fake percentage scores if AI evaluation failed on real spoken responses — preserve answers for retry or human review.
        if (! empty($unscoredRealResponses) || $resultsByResponseId->isEmpty()) {
            Log::warning('[ScoreInterviewSessionJob] scoring unavailable for session responses; marking scoring_failed_at', [
                'session_id' => $session->id,
                'unscored_ids' => $unscoredRealResponses,
            ]);
            $updates = ['scoring_failed_at' => now()];
            if (Schema::hasColumn('interview_sessions', 'scoring_attempts')) {
                $updates['scoring_attempts'] = min(250, ((int) ($session->scoring_attempts ?? 0)) + 1);
            }
            $session->update($updates);

            return;
        }

        foreach ($session->responses as $response) {
            $result = $resultsByResponseId->get($response->id);
            $response->update([
                'score' => $result['score'],
                'review_notes' => $result['feedback'],
                'ai_scored' => true,
                'scored_at' => now(),
            ]);
        }

        if ($interview->isTrackRound()) {
            $advancementService->finalizeAndAdvance($session, null);
        } else {
            $advancementService->finalizeStandaloneScoring($session);
        }
    }

    public function failed(Throwable $exception): void
    {
        Log::error('[ScoreInterviewSessionJob] job failed', ['session_id' => $this->interviewSessionId, 'error' => $exception->getMessage()]);
        $session = InterviewSession::find($this->interviewSessionId);
        if ($session) {
            $updates = ['scoring_failed_at' => now()];
            if (Schema::hasColumn('interview_sessions', 'scoring_attempts')) {
                $updates['scoring_attempts'] = min(250, ((int) ($session->scoring_attempts ?? 0)) + 1);
            }
            $session->update($updates);
        }
    }
}
