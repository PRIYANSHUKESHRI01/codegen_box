<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\ActivityLog;
use App\Models\Certificate;
use App\Models\IntegritySession;
use App\Models\InterviewProctoringViolation;
use App\Models\InterviewSession;
use App\Models\User;
use App\Models\VaultPhonePairSession;
use App\Models\VaultProctoringPhoto;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Symfony\Component\HttpFoundation\Response;

/**
 * Superadmin Dual-Camera Vault Proctoring Review API.
 *
 * Streams metadata without touching MEDIUMBLOB `image_data`, and serves raw compressed JPEGs
 * only on the authorized `/photos/{photo}` endpoint with private cache headers.
 */
class SuperAdminVaultProctoringController extends Controller
{
    private const PHOTO_COLUMNS = [
        'id',
        'user_id',
        'surface',
        'interview_id',
        'interview_session_id',
        'soft_skill_session_id',
        'contest_participant_id',
        'integrity_session_id',
        'phone_pair_session_id',
        'camera_source',
        'capture_trigger',
        'suspicious_reason',
        'slot_index',
        'mime_type',
        'width',
        'height',
        'size_bytes',
        'meta',
        'captured_at',
        'expires_at',
    ];

    /**
     * Paginated list of Vault AI Interview sessions with dual-camera photo counts & risk status.
     */
    public function sessions(Request $request): JsonResponse
    {
        $validated = $request->validate([
            'search' => ['nullable', 'string', 'max:80'],
            'stack' => ['nullable', 'string', 'max:50'],
            'status' => ['nullable', 'string', 'in:in_progress,completed,locked'],
            'only_suspicious' => ['nullable', 'boolean'],
            'page' => ['nullable', 'integer', 'min:1'],
            'per_page' => ['nullable', 'integer', 'min:5', 'max:50'],
        ]);

        $perPage = (int) ($validated['per_page'] ?? 20);
        $staleSeconds = (int) config('proctoring.vault_dual_camera.heartbeat_stale_seconds', 35);

        $query = InterviewSession::query()
            ->whereHas('interview', function ($q) use ($validated) {
                if (! empty($validated['stack'])) {
                    $q->where('practice_config->stack_key', $validated['stack']);
                }
            })
            ->where(function ($q) {
                $q->whereHas('interview', fn ($iq) => $iq->whereNotNull('practice_config->qualification_id'))
                    ->orWhereExists(function ($sub) {
                        $sub->selectRaw('1')
                            ->from('vault_proctoring_photos')
                            ->whereColumn('vault_proctoring_photos.interview_session_id', 'interview_sessions.id');
                    })
                    ->orWhereExists(function ($sub) {
                        $sub->selectRaw('1')
                            ->from('vault_phone_pair_sessions')
                            ->whereColumn('vault_phone_pair_sessions.interview_session_id', 'interview_sessions.id');
                    });
            })
            ->where(function ($q) {
                $q->whereHas('proctoringSession')
                    ->orWhereExists(function ($sub) {
                        $sub->selectRaw('1')
                            ->from('vault_proctoring_photos')
                            ->whereColumn('vault_proctoring_photos.interview_session_id', 'interview_sessions.id');
                    })
                    ->orWhereExists(function ($sub) {
                        $sub->selectRaw('1')
                            ->from('vault_phone_pair_sessions')
                            ->whereColumn('vault_phone_pair_sessions.interview_session_id', 'interview_sessions.id');
                    });
            })
            ->with([
                'user:id,name,email,roll_number,college_id,vault_ai_disqualified_at,vault_ai_disqualified_reason,vault_ai_extra_stacks',
                'user.college:id,name',
                'interview:id,title,slug,practice_config',
                'proctoringSession',
            ]);

        if (! empty($validated['search'])) {
            $term = '%'.str_replace(['%', '_'], ['\%', '\_'], trim((string) $validated['search'])).'%';
            $query->whereHas('user', fn ($u) => $u->where('name', 'like', $term)->orWhere('email', 'like', $term)->orWhere('roll_number', 'like', $term));
        }

        if (! empty($validated['status'])) {
            if ($validated['status'] === 'locked') {
                $query->whereHas('proctoringSession', fn ($p) => $p->where('status', 'locked'));
            } else {
                $query->where('status', $validated['status']);
            }
        }

        if (! empty($validated['only_suspicious'])) {
            $query->where(function ($q) {
                $q->whereHas('proctoringSession', fn ($p) => $p->where('violation_count', '>', 0)->orWhere('status', 'locked'))
                    ->orWhereExists(function ($sub) {
                        $sub->selectRaw('1')
                            ->from('vault_proctoring_photos')
                            ->whereColumn('vault_proctoring_photos.interview_session_id', 'interview_sessions.id')
                            ->where('capture_trigger', VaultProctoringPhoto::TRIGGER_SUSPICIOUS);
                    });
            });
        }

        $paginator = $query->orderByDesc('started_at')->orderByDesc('id')->paginate($perPage);
        $sessions = collect($paginator->items());
        $sessionIds = $sessions->pluck('id')->all();

        // Aggregate photo counts in ONE query (never fetching `image_data`).
        $photoStats = VaultProctoringPhoto::query()
            ->selectRaw('interview_session_id, camera_source, capture_trigger, COUNT(*) as cnt, SUM(size_bytes) as total_bytes')
            ->whereIn('interview_session_id', $sessionIds)
            ->groupBy('interview_session_id', 'camera_source', 'capture_trigger')
            ->get()
            ->groupBy('interview_session_id');

        $pairsBySession = VaultPhonePairSession::whereIn('interview_session_id', $sessionIds)
            ->orderByDesc('id')
            ->get()
            ->unique('interview_session_id')
            ->keyBy('interview_session_id');

        $proctorIds = $sessions->map(fn ($s) => $s->proctoringSession?->id)->filter()->values()->all();
        $integrityByProctor = IntegritySession::where('surface', IntegritySession::SURFACE_INTERVIEW)
            ->whereIn('surface_id', $proctorIds)
            ->get(['id', 'uuid', 'surface_id', 'risk_level', 'risk_score', 'status'])
            ->keyBy('surface_id');

        $studentIds = $sessions->pluck('user_id')->filter()->unique()->values()->all();
        $vaultCertsByUser = \Illuminate\Support\Facades\Schema::hasTable('certificates') && $studentIds !== []
            ? Certificate::query()
                ->whereIn('user_id', $studentIds)
                ->where('category', Certificate::CATEGORY_VAULT)
                ->latest('id')
                ->get(['id', 'user_id', 'certificate_code', 'status', 'issued_at'])
                ->unique('user_id')
                ->keyBy('user_id')
            : collect();

        $rows = $sessions->map(function (InterviewSession $s) use ($photoStats, $pairsBySession, $integrityByProctor, $vaultCertsByUser, $staleSeconds) {
            $stats = $photoStats->get($s->id, collect());
            $count = fn (string $source, ?string $trigger = null) => (int) $stats
                ->filter(fn ($r) => $r->camera_source === $source && ($trigger === null || $r->capture_trigger === $trigger))
                ->sum('cnt');
            $totalBytes = (int) $stats->sum('total_bytes');

            $pair = $pairsBySession->get($s->id);
            $ps = $s->proctoringSession;
            $integrity = $ps ? $integrityByProctor->get($ps->id) : null;
            $pc = $s->interview?->practice_config ?? [];
            $vaultCert = $s->user_id ? $vaultCertsByUser->get($s->user_id) : null;

            return [
                'interview_session_id' => $s->id,
                'status' => $s->status,
                'started_at' => $s->started_at?->toIso8601String(),
                'completed_at' => $s->completed_at?->toIso8601String(),
                'score_percent' => $s->composite_score_percent !== null ? (float) $s->composite_score_percent : null,
                'student' => $s->user ? [
                    'id' => $s->user->id,
                    'name' => $s->user->name,
                    'email' => $s->user->email,
                    'roll_number' => $s->user->roll_number,
                    'college' => $s->user->college?->name,
                    'vault_ai_disqualified_at' => $s->user->vault_ai_disqualified_at?->toIso8601String(),
                    'vault_ai_disqualified_reason' => $s->user->vault_ai_disqualified_reason,
                    'vault_ai_extra_stacks' => (int) ($s->user->vault_ai_extra_stacks ?? 0),
                    'vault_certificate' => $vaultCert ? [
                        'certificate_code' => $vaultCert->certificate_code,
                        'status' => $vaultCert->effectiveStatus(),
                        'issued_at' => $vaultCert->issued_at?->toDateString(),
                    ] : null,
                ] : null,
                'interview' => [
                    'id' => $s->interview?->id,
                    'title' => $s->interview?->title,
                    'stack_key' => $pc['stack_key'] ?? null,
                    'series_number' => isset($pc['series_number']) ? (int) $pc['series_number'] : null,
                    'set_number' => isset($pc['set_number']) ? (int) $pc['set_number'] : null,
                ],
                'proctoring' => [
                    'locked' => (bool) $ps?->isLocked(),
                    'violation_count' => (int) ($ps?->violation_count ?? 0),
                    'integrity_uuid' => $integrity?->uuid,
                    'risk_level' => $integrity?->risk_level ?? ($ps?->isLocked() ? 'critical' : (($ps?->violation_count ?? 0) > 0 ? 'high' : 'low')),
                    'risk_score' => (int) ($integrity?->risk_score ?? 0),
                ],
                'back_phone' => $pair ? [
                    'status' => $pair->status,
                    'is_live' => $pair->isLive($staleSeconds),
                    'camera_label' => $pair->camera_label,
                    'connected_at' => $pair->connected_at?->toIso8601String(),
                    'last_heartbeat_at' => $pair->last_heartbeat_at?->toIso8601String(),
                ] : null,
                'photos' => [
                    'total' => $count('front_webcam') + $count('back_phone'),
                    'front_scheduled' => $count('front_webcam', 'scheduled'),
                    'front_suspicious' => $count('front_webcam', 'suspicious'),
                    'back_scheduled' => $count('back_phone', 'scheduled'),
                    'back_suspicious' => $count('back_phone', 'suspicious'),
                    'total_bytes' => $totalBytes,
                ],
            ];
        })->values();

        // Global summary KPIs
        $summary = [
            'active_sessions' => InterviewSession::where('status', InterviewSession::STATUS_IN_PROGRESS)
                ->where(function ($q) {
                    $q->whereHas('interview', fn ($iq) => $iq->whereNotNull('practice_config->qualification_id')
                        ->orWhereIn('practice_config->source', ['mock_round', 'curated_set']))
                        ->orWhereExists(function ($sub) {
                            $sub->selectRaw('1')
                                ->from('vault_phone_pair_sessions')
                                ->whereColumn('vault_phone_pair_sessions.interview_session_id', 'interview_sessions.id');
                        });
                })
                ->count(),
            'connected_phones' => VaultPhonePairSession::where('status', VaultPhonePairSession::STATUS_CONNECTED)
                ->where('last_heartbeat_at', '>=', now()->subSeconds($staleSeconds))
                ->count(),
            'total_photos' => VaultProctoringPhoto::count(),
            'suspicious_photos' => VaultProctoringPhoto::where('capture_trigger', VaultProctoringPhoto::TRIGGER_SUSPICIOUS)->count(),
            'total_storage_kb' => round((float) VaultProctoringPhoto::sum('size_bytes') / 1024, 1),
            'retention_days' => (int) config('proctoring.vault_dual_camera.retention_days', 30),
        ];

        return response()->json([
            'summary' => $summary,
            'data' => $rows,
            'meta' => [
                'total' => $paginator->total(),
                'page' => $paginator->currentPage(),
                'per_page' => $paginator->perPage(),
                'last_page' => $paginator->lastPage(),
            ],
        ]);
    }

    /**
     * Full photo metadata & violations for ONE Vault AI Interview session.
     */
    public function showSession(InterviewSession $interviewSession): JsonResponse
    {
        $interviewSession->loadMissing([
            'user:id,name,email,roll_number,college_id,vault_ai_disqualified_at,vault_ai_disqualified_reason,vault_ai_extra_stacks',
            'user.college:id,name',
            'interview:id,title,slug,practice_config',
            'proctoringSession',
        ]);

        $hasDualCam = ! empty($interviewSession->interview?->practice_config['qualification_id'])
            || ($interviewSession->interview?->requiresDualCameraProctoring() ?? false)
            || VaultProctoringPhoto::where('interview_session_id', $interviewSession->id)->exists()
            || VaultPhonePairSession::where('interview_session_id', $interviewSession->id)->exists();
        abort_unless($interviewSession->interview !== null && $hasDualCam, 404);

        $photos = VaultProctoringPhoto::query()
            ->select(self::PHOTO_COLUMNS)
            ->where('interview_session_id', $interviewSession->id)
            ->where('expires_at', '>', now())
            ->orderBy('captured_at')
            ->orderBy('id')
            ->get()
            ->map(fn (VaultProctoringPhoto $p) => $this->presentPhoto($p));

        $pair = VaultPhonePairSession::where('interview_session_id', $interviewSession->id)
            ->latest('id')
            ->first();

        $violations = [];
        $ps = $interviewSession->proctoringSession;
        if ($ps) {
            $violations = InterviewProctoringViolation::where('interview_proctoring_session_id', $ps->id)
                ->orderBy('occurred_at')
                ->get(['id', 'type', 'counted_toward_lock', 'meta', 'occurred_at'])
                ->map(fn ($v) => [
                    'id' => $v->id,
                    'type' => $v->type,
                    'label' => InterviewProctoringViolation::label($v->type),
                    'strike' => (bool) $v->counted_toward_lock,
                    'meta' => $v->meta,
                    'occurred_at' => $v->occurred_at?->toIso8601String(),
                ]);
        }

        $pc = $interviewSession->interview->practice_config ?? [];
        $vaultCert = \Illuminate\Support\Facades\Schema::hasTable('certificates') && $interviewSession->user
            ? Certificate::query()
                ->where('user_id', $interviewSession->user->id)
                ->where('category', Certificate::CATEGORY_VAULT)
                ->latest('id')
                ->first(['id', 'certificate_code', 'status', 'issued_at'])
            : null;

        return response()->json([
            'session' => [
                'interview_session_id' => $interviewSession->id,
                'status' => $interviewSession->status,
                'started_at' => $interviewSession->started_at?->toIso8601String(),
                'completed_at' => $interviewSession->completed_at?->toIso8601String(),
                'score_percent' => $interviewSession->composite_score_percent !== null ? (float) $interviewSession->composite_score_percent : null,
                'locked' => (bool) $ps?->isLocked(),
                'violation_count' => (int) ($ps?->violation_count ?? 0),
                'student' => $interviewSession->user ? [
                    'id' => $interviewSession->user->id,
                    'name' => $interviewSession->user->name,
                    'email' => $interviewSession->user->email,
                    'roll_number' => $interviewSession->user->roll_number,
                    'college' => $interviewSession->user->college?->name,
                    'vault_ai_disqualified_at' => $interviewSession->user->vault_ai_disqualified_at?->toIso8601String(),
                    'vault_ai_disqualified_reason' => $interviewSession->user->vault_ai_disqualified_reason,
                    'vault_ai_extra_stacks' => (int) ($interviewSession->user->vault_ai_extra_stacks ?? 0),
                    'vault_certificate' => $vaultCert ? [
                        'certificate_code' => $vaultCert->certificate_code,
                        'status' => $vaultCert->effectiveStatus(),
                        'issued_at' => $vaultCert->issued_at?->toDateString(),
                    ] : null,
                ] : null,
                'interview' => [
                    'id' => $interviewSession->interview->id,
                    'title' => $interviewSession->interview->title,
                    'stack_key' => $pc['stack_key'] ?? null,
                    'series_number' => isset($pc['series_number']) ? (int) $pc['series_number'] : null,
                    'set_number' => isset($pc['set_number']) ? (int) $pc['set_number'] : null,
                ],
                'back_phone' => $pair ? [
                    'status' => $pair->status,
                    'camera_label' => $pair->camera_label,
                    'device_meta' => $pair->device_meta,
                    'connected_at' => $pair->connected_at?->toIso8601String(),
                    'last_heartbeat_at' => $pair->last_heartbeat_at?->toIso8601String(),
                ] : null,
            ],
            'photos' => $photos,
            'violations' => $violations,
        ]);
    }

    /**
     * All recent Vault AI dual-camera photos for one student (used in UserManageDrawer -> Vault AI tab).
     */
    public function studentPhotos(User $user): JsonResponse
    {
        $photos = VaultProctoringPhoto::query()
            ->select(self::PHOTO_COLUMNS)
            ->with([
                'interview:id,title,practice_config',
                'softSkillSession.assessment:id,title',
                'contestParticipant.contest:id,title',
            ])
            ->where('user_id', $user->id)
            ->where('expires_at', '>', now())
            ->orderByDesc('captured_at')
            ->limit(150)
            ->get()
            ->map(function (VaultProctoringPhoto $p) {
                $pc = $p->interview?->practice_config ?? [];
                $title = $p->interview?->title
                    ?? $p->softSkillSession?->assessment?->title
                    ?? $p->contestParticipant?->contest?->title;

                return $this->presentPhoto($p) + [
                    'surface' => $p->surface ?? 'interview',
                    'interview_title' => $title,
                    'stack_key' => $pc['stack_key'] ?? null,
                    'series_number' => isset($pc['series_number']) ? (int) $pc['series_number'] : null,
                    'set_number' => isset($pc['set_number']) ? (int) $pc['set_number'] : null,
                ];
            });

        return response()->json([
            'student' => [
                'id' => $user->id,
                'name' => $user->name,
                'email' => $user->email,
                'vault_ai_score' => $user->vault_ai_score !== null ? (float) $user->vault_ai_score : null,
                'vault_ai_disqualified_at' => $user->vault_ai_disqualified_at?->toIso8601String(),
                'vault_ai_disqualified_reason' => $user->vault_ai_disqualified_reason,
            ],
            'photos' => $photos,
            'retention_days' => (int) config('proctoring.vault_dual_camera.retention_days', 30),
        ]);
    }

    /**
     * Stream one compressed JPEG directly out of the database.
     */
    public function showPhoto(VaultProctoringPhoto $photo): Response
    {
        if ($photo->expires_at && $photo->expires_at->isPast()) {
            abort(410, 'Photo retention period (30 days) has expired.');
        }

        return response($photo->image_data, 200, [
            'Content-Type' => $photo->mime_type ?: 'image/jpeg',
            'Content-Length' => (string) strlen($photo->image_data),
            'Cache-Control' => 'private, max-age=300',
            'X-Content-Type-Options' => 'nosniff',
            'Content-Disposition' => 'inline; filename="vault-proctor-'.$photo->id.'.jpg"',
        ]);
    }

    /**
     * Manually delete one compressed Vault proctoring snapshot from DB.
     */
    public function destroyPhoto(Request $request, VaultProctoringPhoto $photo): JsonResponse
    {
        $photoId = $photo->id;
        $userId = $photo->user_id;
        $sessionId = $photo->interview_session_id;
        $pairId = $photo->phone_pair_session_id;
        $source = $photo->camera_source;
        $trigger = $photo->capture_trigger;

        DB::transaction(function () use ($photo, $pairId, $source, $trigger): void {
            if ($pairId !== null && $source === VaultProctoringPhoto::SOURCE_BACK_PHONE) {
                $col = $trigger === VaultProctoringPhoto::TRIGGER_SUSPICIOUS ? 'suspicious_count' : 'scheduled_count';
                VaultPhonePairSession::whereKey($pairId)->update([
                    $col => DB::raw("CASE WHEN {$col} > 0 THEN {$col} - 1 ELSE 0 END"),
                ]);
            }
            $photo->delete();
        });

        ActivityLog::record(
            $request->user(),
            "Deleted Vault proctoring photo #{$photoId}",
            'Vault Proctoring',
            $userId ? "User #{$userId}" : null,
            ['photo_id' => $photoId, 'user_id' => $userId, 'interview_session_id' => $sessionId]
        );

        return response()->json([
            'ok' => true,
            'deleted_id' => $photoId,
        ]);
    }

    /**
     * Delete all stored Vault proctoring snapshots for a single interview session.
     */
    public function destroySessionPhotos(Request $request, InterviewSession $interviewSession): JsonResponse
    {
        $deleted = DB::transaction(function () use ($interviewSession): int {
            $count = VaultProctoringPhoto::where('interview_session_id', $interviewSession->id)->delete();
            VaultPhonePairSession::where('interview_session_id', $interviewSession->id)->update([
                'scheduled_count' => 0,
                'suspicious_count' => 0,
            ]);

            return $count;
        });

        ActivityLog::record(
            $request->user(),
            "Deleted all {$deleted} Vault proctoring photo(s) for session #{$interviewSession->id}",
            'Vault Proctoring',
            $interviewSession->user?->name,
            ['interview_session_id' => $interviewSession->id, 'deleted_count' => $deleted]
        );

        return response()->json([
            'ok' => true,
            'deleted_count' => $deleted,
        ]);
    }

    /**
     * Delete all stored Vault proctoring snapshots for one student.
     */
    public function destroyStudentPhotos(Request $request, User $user): JsonResponse
    {
        $deleted = DB::transaction(function () use ($user): int {
            $count = VaultProctoringPhoto::where('user_id', $user->id)->delete();
            VaultPhonePairSession::where('user_id', $user->id)->update([
                'scheduled_count' => 0,
                'suspicious_count' => 0,
            ]);

            return $count;
        });

        ActivityLog::record(
            $request->user(),
            "Deleted all {$deleted} Vault proctoring photo(s) for student",
            'Vault Proctoring',
            $user->name,
            ['user_id' => $user->id, 'deleted_count' => $deleted]
        );

        return response()->json([
            'ok' => true,
            'deleted_count' => $deleted,
        ]);
    }

    /**
     * Delete all stored Vault proctoring snapshots across every student.
     */
    public function destroyAllPhotos(Request $request): JsonResponse
    {
        $deleted = DB::transaction(function (): int {
            $count = VaultProctoringPhoto::query()->delete();
            VaultPhonePairSession::query()->update([
                'scheduled_count' => 0,
                'suspicious_count' => 0,
            ]);

            return $count;
        });

        ActivityLog::record(
            $request->user(),
            "Bulk-deleted all {$deleted} stored Vault proctoring photos across all users",
            'Vault Proctoring',
            'All Users',
            ['deleted_count' => $deleted]
        );

        return response()->json([
            'ok' => true,
            'deleted_count' => $deleted,
        ]);
    }

    /** @return array<string, mixed> */
    private function presentPhoto(VaultProctoringPhoto $p): array
    {
        return [
            'id' => $p->id,
            'interview_session_id' => $p->interview_session_id,
            'camera_source' => $p->camera_source,
            'capture_trigger' => $p->capture_trigger,
            'suspicious_reason' => $p->suspicious_reason,
            'slot_index' => $p->slot_index,
            'width' => $p->width,
            'height' => $p->height,
            'size_bytes' => $p->size_bytes,
            'meta' => $p->meta,
            'captured_at' => $p->captured_at?->toIso8601String(),
            'expires_at' => $p->expires_at?->toIso8601String(),
            'days_remaining' => $p->expires_at ? max(0, (int) now()->diffInDays($p->expires_at, false)) : 0,
        ];
    }
}
