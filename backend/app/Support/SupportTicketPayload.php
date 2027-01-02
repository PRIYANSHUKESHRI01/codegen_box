<?php

namespace App\Support;

use App\Models\SupportTicket;
use App\Models\SupportTicketReply;

final class SupportTicketPayload
{
    public const STATUS_LABELS = [
        SupportTicket::STATUS_OPEN => 'Sent',
        SupportTicket::STATUS_IN_REVIEW => 'Under Review',
        SupportTicket::STATUS_REPLIED => 'Replied',
        SupportTicket::STATUS_RESOLVED => 'Resolved',
        SupportTicket::STATUS_CLOSED => 'Closed',
    ];

    /**
     * Format a support ticket with its chronological thread and context for both Student & SuperAdmin UIs.
     *
     * @return array<string, mixed>
     */
    public static function format(SupportTicket $ticket): array
    {
        $ticket->loadMissing(['user.college', 'repliedBy', 'replies']);

        return [
            'id' => $ticket->id,
            'ticket_number' => $ticket->ticket_number,
            'user_id' => $ticket->user_id,
            'name' => $ticket->name,
            'email' => $ticket->email,
            'category' => $ticket->category,
            'subject' => $ticket->subject,
            'message' => $ticket->message,
            'status' => $ticket->status,
            'status_label' => self::STATUS_LABELS[$ticket->status] ?? ucfirst(str_replace('_', ' ', (string) $ticket->status)),
            'user_unread' => (bool) $ticket->user_unread,
            'reviewed_at' => $ticket->reviewed_at?->toIso8601String(),
            'replied_at' => $ticket->replied_at?->toIso8601String(),
            'resolved_at' => $ticket->resolved_at?->toIso8601String(),
            'closed_at' => $ticket->closed_at?->toIso8601String(),
            'last_activity_at' => ($ticket->last_activity_at ?? $ticket->updated_at ?? $ticket->created_at)?->toIso8601String(),
            'created_at' => $ticket->created_at?->toIso8601String(),
            'updated_at' => $ticket->updated_at?->toIso8601String(),
            'replied_by' => $ticket->repliedBy ? [
                'id' => $ticket->repliedBy->id,
                'name' => $ticket->repliedBy->name,
                'email' => $ticket->repliedBy->email,
            ] : null,
            'student' => $ticket->user ? [
                'id' => $ticket->user->id,
                'name' => $ticket->user->name,
                'email' => $ticket->user->email,
                'roll_number' => $ticket->user->roll_number,
                'graduation_year' => $ticket->user->graduation_year,
                'college_name' => $ticket->user->college?->name,
                'college_short_code' => $ticket->user->college?->short_code,
            ] : null,
            'metadata' => $ticket->metadata ?? [],
            'replies_count' => $ticket->replies->count(),
            'replies' => $ticket->replies->map(fn (SupportTicketReply $r) => [
                'id' => $r->id,
                'sender_type' => $r->sender_type,
                'sender_name' => $r->sender_name,
                'sender_email' => $r->sender_email,
                'message' => $r->message,
                'email_sent' => (bool) $r->email_sent,
                'email_sent_at' => $r->email_sent_at?->toIso8601String(),
                'created_at' => $r->created_at?->toIso8601String(),
            ])->values()->all(),
        ];
    }
}
