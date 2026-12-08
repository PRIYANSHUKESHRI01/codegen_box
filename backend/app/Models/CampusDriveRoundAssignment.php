<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

class CampusDriveRoundAssignment extends Model
{
    public const STATUS_ASSIGNED = 'assigned';

    public const STATUS_IN_PROGRESS = 'in_progress';

    public const STATUS_COMPLETED = 'completed';

    public const STATUS_SHORTLISTED = 'shortlisted';

    public const STATUS_REJECTED = 'rejected';

    protected $fillable = [
        'campus_drive_id',
        'campus_drive_round_id',
        'user_id',
        'college_id',
        'roll_number_snapshot',
        'study_year_snapshot',
        'branch_code_snapshot',
        'department_snapshot',
        'rotation_index',
        'assigned_question_set_id',
        'assigned_set_number',
        'assigned_set_label',
        'soft_skill_assessment_id',
        'soft_skill_session_id',
        'contest_participant_id',
        'interview_session_id',
        'status',
        'marks_obtained',
        'score_percent',
        'passed',
        'started_at',
        'completed_at',
    ];

    protected function casts(): array
    {
        return [
            'study_year_snapshot' => 'integer',
            'rotation_index' => 'integer',
            'assigned_set_number' => 'integer',
            'marks_obtained' => 'float',
            'score_percent' => 'float',
            'passed' => 'boolean',
            'started_at' => 'datetime',
            'completed_at' => 'datetime',
        ];
    }

    public function drive(): BelongsTo
    {
        return $this->belongsTo(CampusDrive::class, 'campus_drive_id');
    }

    public function round(): BelongsTo
    {
        return $this->belongsTo(CampusDriveRound::class, 'campus_drive_round_id');
    }

    public function user(): BelongsTo
    {
        return $this->belongsTo(User::class);
    }

    public function college(): BelongsTo
    {
        return $this->belongsTo(College::class);
    }

    public function assignedQuestionSet(): BelongsTo
    {
        return $this->belongsTo(SoftSkillAssessment::class, 'assigned_question_set_id');
    }

    public function softSkillAssessment(): BelongsTo
    {
        return $this->belongsTo(SoftSkillAssessment::class, 'soft_skill_assessment_id');
    }

    public function softSkillSession(): BelongsTo
    {
        return $this->belongsTo(SoftSkillSession::class, 'soft_skill_session_id');
    }

    public function contestParticipant(): BelongsTo
    {
        return $this->belongsTo(ContestParticipant::class, 'contest_participant_id');
    }

    public function interviewSession(): BelongsTo
    {
        return $this->belongsTo(InterviewSession::class, 'interview_session_id');
    }
}
