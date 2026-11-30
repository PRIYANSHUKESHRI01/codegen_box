<?php

namespace App\Services\Reports;

use App\Models\IntegrityEvidence;
use App\Models\IntegrityEvent;
use App\Models\IntegritySession;
use App\Models\Interview;
use App\Models\InterviewProctoringSession;
use App\Models\InterviewProctoringViolation;
use App\Models\InterviewResponse;
use App\Models\InterviewSession;
use App\Models\User;
use App\Services\Integrity\EventCatalog;
use App\Services\Integrity\EvidenceVault;
use App\Services\InterviewProctoringService;
use App\Services\Interviews\InterviewAudience;
use Illuminate\Support\Carbon;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Storage;

/**
 * What a college's mock AI interview produced — for the results screen, the cohort PDF and the single-student PDF. Everything
 * is computed from the stored sittings and the scores already on them (AI-scored or reviewer-scored); nothing is estimated.
 *
 * "Audience" is who the interview was FOR (InterviewAudience); a student who sat it but is no longer in the audience (the TPO
 * narrowed it afterwards) still appears, because their result is real.
 */
class MockInterviewReportService
{
    /** A sitting this good or better counts as a pass when the interview has no target of its own. */
    public const DEFAULT_TARGET = 60;

    public const BUCKETS = [[0, 39, '0–39'], [40, 59, '40–59'], [60, 79, '60–79'], [80, 100, '80–100']];

    public function __construct(private readonly InterviewAudience $audience) {}

    public static function tier(?float $score): string
    {
        return match (true) {
            $score === null => 'Not scored',
            $score >= 75 => 'Strong',
            $score >= 50 => 'Developing',
            default => 'Needs practice',
        };
    }

    /** @return array<string, mixed> */
    public function cohort(Interview $interview): array
    {
        $interview->loadMissing('owningCollege:id,name,city,state');

        $target = $interview->qualifying_score_percent !== null ? (float) $interview->qualifying_score_percent : (float) self::DEFAULT_TARGET;

        $audience = $this->audience->students($interview);
        $sessions = InterviewSession::query()
            ->where('interview_id', $interview->id)
            ->with(['user:id,name,roll_number,section,branch,is_blocked', 'proctoringSession:id,interview_session_id,violation_count,status'])
            ->withCount('responses')
            ->get();

        $questionCount = $interview->interviewQuestions()->count();

        $rows = [];
        $seen = [];

        foreach ($sessions as $s) {
            $u = $s->user;
            if ($u === null) {
                continue;
            }
            $seen[$u->id] = true;
            $score = $s->hasScoreAvailable() ? (float) $s->composite_score_percent : null;
            $rows[] = [
                'session_id' => $s->id,
                'student_id' => $u->id,
                'name' => $u->name,
                'roll_number' => $u->roll_number,
                'section' => $u->section,
                'branch' => $u->branch,
                'status' => $s->status,
                'score' => $score,
                'tier' => self::tier($score),
                'answered' => (int) $s->responses_count,
                'questions' => $questionCount,
                'strikes' => (int) ($s->proctoringSession?->violation_count ?? 0),
                'locked' => $s->proctoringSession?->status === 'locked',
                'started_at' => $s->started_at?->toIso8601String(),
                'completed_at' => $s->completed_at?->toIso8601String(),
                'scoring_failed' => $s->scoringFailed(),
            ];
        }

        $notAttempted = $audience->reject(fn (User $u) => isset($seen[$u->id]))
            ->map(fn (User $u) => ['student_id' => $u->id, 'name' => $u->name, 'roll_number' => $u->roll_number, 'section' => $u->section, 'branch' => $u->branch, 'blocked' => (bool) $u->is_blocked])
            ->sortBy('name', SORT_NATURAL | SORT_FLAG_CASE)->values()->all();

        // Ranked by score (unscored last), then name; rank only for scored sittings.
        usort($rows, fn (array $a, array $b) => [$b['score'] ?? -1, $a['name']] <=> [$a['score'] ?? -1, $b['name']]);
        $rank = 0;
        foreach ($rows as &$row) {
            $row['rank'] = $row['score'] !== null ? ++$rank : null;
        }
        unset($row);

        $scored = array_values(array_filter($rows, fn (array $r) => $r['score'] !== null));
        $scores = array_column($scored, 'score');
        sort($scores);

        $completed = count(array_filter($rows, fn (array $r) => $r['status'] === InterviewSession::STATUS_COMPLETED));
        $inProgress = count(array_filter($rows, fn (array $r) => $r['status'] === InterviewSession::STATUS_IN_PROGRESS));
        $audienceSize = count($seen) + count($notAttempted);

        $distribution = array_map(fn (array $b) => [
            'label' => $b[2],
            'count' => count(array_filter($scores, fn ($s) => $s >= $b[0] && $s < ($b[1] === 100 ? 101 : $b[1] + 1))),
        ], self::BUCKETS);

        $data = [
            'interview' => [
                'id' => $interview->id,
                'slug' => $interview->slug,
                'title' => $interview->title,
                'description' => $interview->description,
                'status' => $interview->status,
                'schedule_state' => $interview->scheduleState(),
                'opens_at' => $interview->opens_at?->toIso8601String(),
                'closes_at' => $interview->closes_at?->toIso8601String(),
                'audience' => $this->audience->describe($interview),
                'target_score' => (int) $target,
                'question_count' => $questionCount,
                'created_at' => $interview->created_at?->toIso8601String(),
            ],
            'college' => ['name' => $interview->owningCollege?->name, 'city' => $interview->owningCollege?->city, 'state' => $interview->owningCollege?->state],
            'generated_at' => now()->toIso8601String(),
            'participation' => [
                'audience' => $audienceSize,
                'started' => count($rows),
                'completed' => $completed,
                'in_progress' => $inProgress,
                'not_started' => count($notAttempted),
                'scored' => count($scored),
                'completion_rate' => $audienceSize > 0 ? (int) round($completed / $audienceSize * 100) : 0,
            ],
            'scores' => [
                'average' => $scores === [] ? null : round(array_sum($scores) / count($scores), 1),
                'median' => $scores === [] ? null : $this->median($scores),
                'highest' => $scores === [] ? null : max($scores),
                'lowest' => $scores === [] ? null : min($scores),
                'target' => (int) $target,
                'pass_count' => count(array_filter($scores, fn ($s) => $s >= $target)),
                'pass_rate' => $scores === [] ? null : (int) round(count(array_filter($scores, fn ($s) => $s >= $target)) / count($scores) * 100),
                'distribution' => $distribution,
            ],
            'questions' => $this->questions($interview),
            'categories' => $this->categories($interview),
            'integrity' => [
                'students_flagged' => count(array_filter($rows, fn (array $r) => $r['strikes'] > 0)),
                'locked' => count(array_filter($rows, fn (array $r) => $r['locked'])),
                'total_strikes' => array_sum(array_column($rows, 'strikes')),
            ],
            'students' => $rows,
            'not_attempted' => $notAttempted,
            'top' => array_slice($scored, 0, 5),
            'needs_support' => array_slice(array_reverse($scored), 0, 5),
        ];

        $data['insights'] = $this->insights($data);

        return $data;
    }

    /**
     * One student's sitting in full: score, every question with their answer and the feedback, and what the proctoring recorded.
     *
     * @return array<string, mixed>
     */
    public function sitting(InterviewSession $session): array
    {
        $session->loadMissing([
            'interview:id,title,slug,description,owning_college_id,qualifying_score_percent',
            'interview.owningCollege:id,name,city,state',
            'user:id,name,email,roll_number,section,branch,college_id',
            'proctoringSession.violations.interviewQuestion:id,display_order',
        ]);

        $interview = $session->interview;
        $responses = $session->responses()
            ->with('interviewQuestion.questionBank:id,question_text,category,difficulty,expected_duration_seconds')
            ->get()
            ->sortBy(fn (InterviewResponse $r) => $r->interviewQuestion?->display_order ?? 0)
            ->values();

        $questions = $responses->map(function (InterviewResponse $r) {
            $bank = $r->interviewQuestion?->questionBank;

            return [
                'order' => ($r->interviewQuestion?->display_order ?? 0) + 1,
                'question' => $bank?->question_text ?? '—',
                'category' => $bank?->category,
                'difficulty' => $bank?->difficulty,
                'answer' => trim((string) $r->transcript_text),
                'score' => $r->score,
                'feedback' => $r->review_notes,
                'seconds' => $r->audio_duration_seconds,
                'reviewed_by_human' => $r->score !== null && ! $r->ai_scored,
            ];
        })->all();

        $scored = array_values(array_filter($questions, fn (array $q) => $q['score'] !== null));
        $score = $session->hasScoreAvailable() ? (float) $session->composite_score_percent : null;
        $target = $interview->qualifying_score_percent !== null ? (float) $interview->qualifying_score_percent : (float) self::DEFAULT_TARGET;

        $byCategory = collect($scored)->groupBy(fn (array $q) => $q['category'] ?? 'general')
            ->map(fn ($qs, $cat) => ['category' => (string) $cat, 'average' => (int) round($qs->avg('score')), 'answers' => $qs->count()])
            ->sortByDesc('answers')->values()->all();

        $ps = $session->proctoringSession;
        $photo = $this->resolveCandidatePhoto($ps);
        $events = $this->buildConductEvents($session, $ps);
        $warningCount = count(array_filter($events, fn (array $e) => $e['kind'] === 'warning'));
        $strikeEventCount = count(array_filter($events, fn (array $e) => $e['kind'] === 'strike'));

        $sorted = $scored;
        usort($sorted, fn (array $a, array $b) => $b['score'] <=> $a['score']);

        return [
            'generated_at' => now()->toIso8601String(),
            'interview' => ['title' => $interview->title, 'slug' => $interview->slug, 'description' => $interview->description, 'target_score' => (int) $target],
            'college' => ['name' => $interview->owningCollege?->name, 'city' => $interview->owningCollege?->city, 'state' => $interview->owningCollege?->state],
            'student' => ['id' => $session->user->id, 'name' => $session->user->name, 'email' => $session->user->email, 'roll_number' => $session->user->roll_number, 'section' => $session->user->section, 'branch' => $session->user->branch],
            'result' => [
                'status' => $session->status,
                'score' => $score,
                'tier' => self::tier($score),
                'passed' => $score !== null ? $score >= $target : null,
                'answered' => count($questions),
                'started_at' => $session->started_at?->toIso8601String(),
                'completed_at' => $session->completed_at?->toIso8601String(),
                'minutes' => $session->started_at && $session->completed_at ? max(1, (int) round($session->started_at->diffInSeconds($session->completed_at) / 60)) : null,
                'scored_by' => $session->reviewed_at !== null ? 'reviewer' : ($session->ai_scored_at !== null ? 'ai' : null),
                'scoring_failed' => $session->scoringFailed(),
            ],
            'questions' => $questions,
            'categories' => $byCategory,
            'strongest' => array_slice($sorted, 0, 2),
            'weakest' => count($sorted) > 2 ? array_slice(array_reverse($sorted), 0, 2) : [],
            'integrity' => [
                'strikes' => (int) ($ps?->violation_count ?? 0),
                'warnings' => $warningCount,
                'strike_events' => $strikeEventCount,
                'locked' => $ps?->status === 'locked',
                'photo_data_uri' => $photo['data_uri'],
                'photo_captured_at' => $photo['captured_at'],
                'events' => $events,
            ],
        ];
    }

    /** @return list<array<string, mixed>> */
    private function questions(Interview $interview): array
    {
        $stats = DB::table('interview_responses as r')
            ->join('interview_questions as q', 'q.id', '=', 'r.interview_question_id')
            ->where('q.interview_id', $interview->id)
            ->groupBy('r.interview_question_id')
            ->selectRaw('r.interview_question_id as qid, count(*) as answered, avg(r.score) as average')
            ->get()->keyBy('qid');

        return $interview->interviewQuestions()->with('questionBank:id,question_text,category,difficulty')->orderBy('display_order')->get()
            ->map(function ($q, $i) use ($stats) {
                $st = $stats[$q->id] ?? null;

                return [
                    'order' => $i + 1,
                    'question' => $q->questionBank?->question_text ?? '—',
                    'category' => $q->questionBank?->category,
                    'difficulty' => $q->questionBank?->difficulty,
                    'answered' => (int) ($st->answered ?? 0),
                    'average' => $st && $st->average !== null ? (int) round((float) $st->average) : null,
                ];
            })->all();
    }

    /** @return list<array{category: string, average: int, answers: int}> */
    private function categories(Interview $interview): array
    {
        return DB::table('interview_responses as r')
            ->join('interview_questions as q', 'q.id', '=', 'r.interview_question_id')
            ->join('interview_question_banks as b', 'b.id', '=', 'q.interview_question_bank_id')
            ->where('q.interview_id', $interview->id)
            ->whereNotNull('r.score')
            ->groupBy('b.category')
            ->selectRaw('b.category as category, avg(r.score) as average, count(*) as answers')
            ->orderByDesc('answers')
            ->get()
            ->map(fn ($c) => ['category' => (string) $c->category, 'average' => (int) round((float) $c->average), 'answers' => (int) $c->answers])
            ->all();
    }

    /** @return list<string> plain sentences a TPO can act on, each backed by a number in the report */
    private function insights(array $d): array
    {
        $p = $d['participation'];
        $s = $d['scores'];
        $out = [];

        if ($p['audience'] === 0) {
            return ['Nobody is in this interview\'s audience yet.'];
        }

        $out[] = "{$p['completed']} of {$p['audience']} students ({$p['completion_rate']}%) completed it".($p['in_progress'] > 0 ? ", {$p['in_progress']} more are part-way through" : '').'.';

        if ($p['not_started'] > 0) {
            $out[] = "{$p['not_started']} student(s) have not started: they are listed in the report so you can follow up.";
        }
        if ($s['average'] !== null) {
            $out[] = "Average score {$s['average']}% (median {$s['median']}%); {$s['pass_count']} of {$p['scored']} scored sittings reached the {$s['target']}% target.";
        }

        $cats = $d['categories'];
        if (count($cats) >= 2) {
            $sorted = $cats;
            usort($sorted, fn (array $a, array $b) => $a['average'] <=> $b['average']);
            $weak = $sorted[0];
            $strong = end($sorted);
            if ($strong['average'] - $weak['average'] >= 10) {
                $out[] = 'Weakest area: '.$weak['category']." ({$weak['average']}%); strongest: ".$strong['category']." ({$strong['average']}%).";
            }
        }

        $hardest = collect($d['questions'])->filter(fn (array $q) => $q['average'] !== null && $q['answered'] >= 3)->sortBy('average')->first();
        if ($hardest && $hardest['average'] < 50) {
            $out[] = "Question {$hardest['order']} was the hardest for the group (average {$hardest['average']}%): worth revisiting in class.";
        }

        if ($d['integrity']['students_flagged'] > 0) {
            $out[] = "{$d['integrity']['students_flagged']} sitting(s) recorded proctoring strikes".($d['integrity']['locked'] > 0 ? " and {$d['integrity']['locked']} were locked out" : '').'.';
        }

        return $out;
    }

    /** @param  list<float>  $sortedScores */
    private function median(array $sortedScores): float
    {
        $n = count($sortedScores);
        $mid = intdiv($n, 2);

        return round($n % 2 ? $sortedScores[$mid] : ($sortedScores[$mid - 1] + $sortedScores[$mid]) / 2, 1);
    }

    private function violationLabel(string $type): string
    {
        return match ($type) {
            InterviewProctoringViolation::TYPE_FULLSCREEN_EXIT => 'Left full screen',
            InterviewProctoringViolation::TYPE_TAB_SWITCH => 'Switched tab',
            InterviewProctoringViolation::TYPE_DEVTOOLS_DETECTED => 'Opened developer tools',
            InterviewProctoringViolation::TYPE_PASTE_ATTEMPT => 'Tried to paste',
            InterviewProctoringViolation::TYPE_WINDOW_BLUR => 'Window lost focus',
            InterviewProctoringViolation::TYPE_CONTEXT_MENU_BLOCKED => 'Right-click blocked',
            InterviewProctoringViolation::TYPE_TAB_CLOSE_ATTEMPT => 'Tried to close the tab',
            default => EventCatalog::label($type),
        };
    }

    /**
     * Resolves the candidate's lobby snapshot as an embedded JPEG data URI so Dompdf
     * renders it offline without remote fetches, falling back to earliest encrypted
     * webcam evidence for older sessions that predate identity_photo_path.
     *
     * @return array{data_uri: ?string, captured_at: ?string}
     */
    private function resolveCandidatePhoto(?InterviewProctoringSession $ps): array
    {
        if ($ps === null) {
            return ['data_uri' => null, 'captured_at' => null];
        }

        if ($ps->identity_photo_path && Storage::disk('local')->exists($ps->identity_photo_path)) {
            $bytes = Storage::disk('local')->get($ps->identity_photo_path);
            if ($bytes !== null && $bytes !== '') {
                return [
                    'data_uri' => 'data:image/jpeg;base64,'.base64_encode($bytes),
                    'captured_at' => ($ps->identity_photo_captured_at ?? $ps->consented_at)?->toIso8601String(),
                ];
            }
        }

        $integritySession = IntegritySession::where('surface', IntegritySession::SURFACE_INTERVIEW)
            ->where('surface_id', $ps->id)
            ->first(['id']);

        if ($integritySession === null) {
            return ['data_uri' => null, 'captured_at' => null];
        }

        $evidence = IntegrityEvidence::where('integrity_session_id', $integritySession->id)
            ->where('kind', 'webcam')
            ->orderBy('captured_at')
            ->first();

        if ($evidence === null) {
            return ['data_uri' => null, 'captured_at' => null];
        }

        $raw = app(EvidenceVault::class)->read($evidence);
        if ($raw === null) {
            return ['data_uri' => null, 'captured_at' => null];
        }

        $compact = InterviewProctoringService::compactJpegFromBytes($raw, 220, 62);
        if ($compact === null) {
            return ['data_uri' => null, 'captured_at' => null];
        }

        return [
            'data_uri' => 'data:image/jpeg;base64,'.base64_encode($compact),
            'captured_at' => $evidence->captured_at?->toIso8601String(),
        ];
    }

    /**
     * Merges proctoring violations (strikes + browser warnings) with unmirrored telemetry
     * warnings from integrity_events, annotated with exact elapsed minutes & seconds and
     * full explanatory detail messages.
     *
     * @return list<array<string, mixed>>
     */
    private function buildConductEvents(InterviewSession $session, ?InterviewProctoringSession $ps): array
    {
        if ($ps === null) {
            return [];
        }

        $startRef = collect([$session->started_at, $ps->consented_at, $session->created_at])
            ->filter(fn ($d) => $d !== null)
            ->sortBy(fn (Carbon $d) => $d->getTimestamp())
            ->first();

        $events = [];
        $seen = [];

        foreach ($ps->violations->sortBy('occurred_at') as $v) {
            /** @var InterviewProctoringViolation $v */
            $meta = is_array($v->meta) ? $v->meta : [];
            $isStrike = (bool) $v->counted_toward_lock;
            $qOrder = $v->interviewQuestion?->display_order !== null ? ($v->interviewQuestion->display_order + 1) : null;
            $occurredAt = $v->occurred_at;
            $elapsedSec = ($startRef && $occurredAt) ? max(0, (int) $startRef->diffInSeconds($occurredAt, false)) : null;

            $events[] = [
                'kind' => $isStrike ? 'strike' : 'warning',
                'type' => $v->type,
                'label' => $this->violationLabel($v->type),
                'detail' => $this->violationDetail($v->type, $meta, $isStrike, $qOrder),
                'counted' => $isStrike,
                'question_order' => $qOrder,
                'elapsed_seconds' => $elapsedSec,
                'elapsed' => self::formatMinutesSeconds($elapsedSec),
                'at' => $occurredAt?->toIso8601String(),
                '_ts' => $occurredAt?->getTimestamp() ?? 0,
            ];

            if ($occurredAt !== null) {
                $seen[] = ['type' => $v->type, 'ts' => $occurredAt->getTimestamp()];
            }
        }

        $integritySession = IntegritySession::where('surface', IntegritySession::SURFACE_INTERVIEW)
            ->where('surface_id', $ps->id)
            ->first(['id']);

        if ($integritySession !== null) {
            $ignoredLifecycle = [
                'session_started', 'session_resumed', 'session_ended', 'focus_regained',
                'attempt_locked', 'instance_replaced', 'guardian_paired', 'guardian_started',
            ];

            $rows = IntegrityEvent::where('integrity_session_id', $integritySession->id)
                ->whereNotIn('type', $ignoredLifecycle)
                ->orderBy('occurred_at')
                ->get();

            foreach ($rows as $row) {
                $occurredAt = $row->occurred_at;
                $ts = $occurredAt?->getTimestamp() ?? 0;

                // Skip rows already mirrored into interview_proctoring_violations within +-2 seconds
                $duplicate = false;
                foreach ($seen as $s) {
                    if ($s['type'] === $row->type && abs($s['ts'] - $ts) <= 2) {
                        $duplicate = true;
                        break;
                    }
                }
                if ($duplicate) {
                    continue;
                }

                $meta = $row->data();
                $isStrike = ((int) $row->strike) > 0;
                $elapsedSec = ($startRef && $occurredAt) ? max(0, (int) $startRef->diffInSeconds($occurredAt, false)) : null;

                $events[] = [
                    'kind' => $isStrike ? 'strike' : 'warning',
                    'type' => $row->type,
                    'label' => $this->violationLabel($row->type),
                    'detail' => $this->violationDetail($row->type, $meta, $isStrike, null),
                    'counted' => $isStrike,
                    'question_order' => null,
                    'elapsed_seconds' => $elapsedSec,
                    'elapsed' => self::formatMinutesSeconds($elapsedSec),
                    'at' => $occurredAt?->toIso8601String(),
                    '_ts' => $ts,
                ];
            }
        }

        usort($events, fn (array $a, array $b) => $a['_ts'] <=> $b['_ts']);

        return array_map(function (array $e) {
            unset($e['_ts']);

            return $e;
        }, $events);
    }

    /**
     * Produces a detailed, audit-ready explanation of why a warning or strike was issued.
     *
     * @param  array<string, mixed>  $meta
     */
    private function violationDetail(string $type, array $meta, bool $isStrike, ?int $questionOrder): string
    {
        $parts = [];

        $reason = match ($type) {
            InterviewProctoringViolation::TYPE_PROHIBITED_OBJECT => $this->describeObjectEvent($meta, 'Prohibited background object or second screen detected on camera'),
            InterviewProctoringViolation::TYPE_PHONE_DETECTED => $this->describeObjectEvent($meta, 'Mobile phone or handheld device detected in the camera frame'),
            InterviewProctoringViolation::TYPE_FACE_MISMATCH => $this->describeFaceMismatch($meta),
            InterviewProctoringViolation::TYPE_MULTIPLE_FACES => ! empty($meta['grace_period_exceeded'])
                ? sprintf('Multiple faces remained visible in the camera past the %ss grace period (%s faces detected)', (string) ($meta['grace_seconds'] ?? '6'), (string) ($meta['faces'] ?? '2+'))
                : sprintf('Multiple faces (%s) briefly appeared in the camera frame', (string) ($meta['faces'] ?? '2+')),
            InterviewProctoringViolation::TYPE_VOICE_MISMATCH => $this->describeVoiceMismatch($meta),
            InterviewProctoringViolation::TYPE_FULLSCREEN_EXIT => 'Candidate exited fullscreen mode during the proctored interview',
            InterviewProctoringViolation::TYPE_TAB_SWITCH => 'Candidate switched to another browser tab or external window',
            InterviewProctoringViolation::TYPE_DEVTOOLS_DETECTED => 'Browser developer tools or inspect console was opened',
            InterviewProctoringViolation::TYPE_PASTE_ATTEMPT => 'Clipboard paste shortcut or action was attempted during the interview',
            InterviewProctoringViolation::TYPE_WINDOW_BLUR => 'Interview browser window lost input focus',
            InterviewProctoringViolation::TYPE_CONTEXT_MENU_BLOCKED => 'Right-click context menu was attempted inside the exam window',
            InterviewProctoringViolation::TYPE_TAB_CLOSE_ATTEMPT => 'Candidate attempted to close or navigate away from the interview tab',
            'focus_lost' => isset($meta['duration_ms'])
                ? sprintf('Exam window lost focus for %.1f seconds', ((float) $meta['duration_ms']) / 1000)
                : 'Exam window lost active focus',
            'speech_detected' => 'Unprompted background or candidate speech detected outside an active answer window',
            'no_face' => 'No face was visible inside the webcam frame during a scheduled check',
            'face_away' => 'Gaze moved outside the monitored screen region (beyond screen boundary tolerance)',
            'camera_frozen' => 'Webcam video stream appeared frozen or static',
            'camera_blocked' => 'Webcam lens appeared covered, obstructed, or blank',
            'camera_lost' => 'Webcam stream disconnected during the session',
            'virtual_camera' => 'A virtual or software-simulated camera device was detected',
            'mic_lost' => 'Microphone audio input disconnected during the interview',
            'screen_share_stopped' => 'Entire-screen share was stopped by the candidate mid-interview',
            'screen_share_changed' => 'Screen share changed from entire screen to a single tab or window',
            'multi_monitor' => 'Multiple displays / extended monitor configuration detected',
            'telemetry_gap' => 'Heartbeat signal between browser and proctoring server was interrupted',
            'ip_changed' => 'Client network IP address changed mid-session',
            'webrtc_ip_mismatch' => 'WebRTC peer IP did not match the session connection address',
            'screenshot_key' => 'System screenshot key combination was pressed',
            'shortcut_blocked' => 'Restricted keyboard shortcut was intercepted and blocked',
            'offline_period' => 'Candidate browser went offline temporarily during the session',
            default => $this->violationLabel($type),
        };

        $parts[] = $reason.'.';

        if (! empty($meta['note']) && is_string($meta['note'])) {
            $parts[] = trim($meta['note']);
        }
        if ($questionOrder !== null) {
            $parts[] = "Occurred during Q{$questionOrder}.";
        }
        if ($isStrike && empty($meta['grace_period_exceeded'])) {
            $parts[] = 'Counted as an official proctoring strike.';
        }

        return implode(' ', $parts);
    }

    /** @param array<string, mixed> $meta */
    private function describeObjectEvent(array $meta, string $fallback): string
    {
        $object = $meta['object'] ?? $meta['label'] ?? null;
        $score = isset($meta['score']) ? round(((float) $meta['score']) * (((float) $meta['score']) <= 1 ? 100 : 1)) : null;

        if (is_string($object) && $object !== '') {
            $label = ucfirst(str_replace('_', ' ', $object));

            return $score !== null
                ? "Detected object '{$label}' in background/camera frame ({$score}% confidence)"
                : "Detected prohibited object '{$label}' in background/camera frame";
        }

        return $score !== null ? "{$fallback} ({$score}% confidence)" : $fallback;
    }

    /** @param array<string, mixed> $meta */
    private function describeFaceMismatch(array $meta): string
    {
        if (isset($meta['similarity'])) {
            $pct = round(((float) $meta['similarity']) * (((float) $meta['similarity']) <= 1 ? 100 : 1), 1);

            return "Live webcam face did not match verified lobby identity ({$pct}% similarity)";
        }

        return 'Live webcam face did not match the candidate photo verified at check-in';
    }

    /** @param array<string, mixed> $meta */
    private function describeVoiceMismatch(array $meta): string
    {
        if (! empty($meta['reason']) && is_string($meta['reason'])) {
            return 'Voice biometric check flagged a mismatch: '.trim($meta['reason']);
        }
        if (isset($meta['similarity'])) {
            $pct = round(((float) $meta['similarity']) * (((float) $meta['similarity']) <= 1 ? 100 : 1), 1);

            return "Spoken audio did not match enrolled voiceprint ({$pct}% similarity)";
        }

        return 'Spoken audio did not match the enrolled baseline voiceprint';
    }

    private static function formatMinutesSeconds(?int $seconds): string
    {
        if ($seconds === null) {
            return '—';
        }

        return sprintf('%02dm %02ds', intdiv($seconds, 60), $seconds % 60);
    }
}
