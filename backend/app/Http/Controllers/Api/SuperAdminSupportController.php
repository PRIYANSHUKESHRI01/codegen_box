<?php

namespace App\Http\Controllers\Api;

use App\Enums\NotificationType;
use App\Http\Controllers\Controller;
use App\Mail\SupportTicketReplyMail;
use App\Models\SupportTicket;
use App\Models\SupportTicketReply;
use App\Services\NotificationService;
use App\Support\SupportTicketPayload;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Log;
use Illuminate\Support\Facades\Mail;
use Illuminate\Support\Str;
use Illuminate\Validation\Rule;

/**
 * SuperAdmin Support Desk for AptBot Queries (`support@aptrun.com`).
 * Allows searching, inspecting, transitioning lifecycle statuses (`open` -> `in_review` -> `replied` ->
 * `resolved` -> `closed`), previewing the exact branded email template, and dispatching official
 * replies strictly from `support@aptrun.com` while pushing real-time in-app notifications.
 */
class SuperAdminSupportController extends Controller
{
    public function index(Request $request): JsonResponse
    {
        $statusFilter = trim((string) $request->query('status', ''));
        $categoryFilter = trim((string) $request->query('category', ''));
        $search = trim((string) $request->query('search', ''));

        $baseQuery = SupportTicket::query();

        $totalCount = (clone $baseQuery)->count();
        $counts = [
            'all' => $totalCount,
            'total' => $totalCount,
            'open' => (clone $baseQuery)->where('status', SupportTicket::STATUS_OPEN)->count(),
            'in_review' => (clone $baseQuery)->where('status', SupportTicket::STATUS_IN_REVIEW)->count(),
            'replied' => (clone $baseQuery)->where('status', SupportTicket::STATUS_REPLIED)->count(),
            'resolved' => (clone $baseQuery)->where('status', SupportTicket::STATUS_RESOLVED)->count(),
            'closed' => (clone $baseQuery)->where('status', SupportTicket::STATUS_CLOSED)->count(),
        ];

        $query = SupportTicket::query()
            ->with(['user.college', 'repliedBy', 'replies']);

        if ($statusFilter !== '' && in_array($statusFilter, SupportTicket::STATUSES, true)) {
            $query->where('status', $statusFilter);
        }

        if ($categoryFilter !== '' && $categoryFilter !== 'all') {
            $query->where('category', $categoryFilter);
        }

        if ($search !== '') {
            $query->where(function ($sub) use ($search) {
                $sub->where('ticket_number', 'like', "%{$search}%")
                    ->orWhere('name', 'like', "%{$search}%")
                    ->orWhere('email', 'like', "%{$search}%")
                    ->orWhere('subject', 'like', "%{$search}%")
                    ->orWhere('message', 'like', "%{$search}%");
            });
        }

        $tickets = $query
            ->orderByRaw("CASE status WHEN 'open' THEN 0 WHEN 'in_review' THEN 1 WHEN 'replied' THEN 2 WHEN 'resolved' THEN 3 ELSE 4 END")
            ->orderByRaw('COALESCE(last_activity_at, updated_at, created_at) DESC')
            ->paginate(40);

        $tickets->getCollection()->transform(fn (SupportTicket $t) => SupportTicketPayload::format($t));

        return response()->json([
            'tickets' => $tickets,
            'counts' => $counts,
            'from_email' => SupportTicketReplyMail::SUPPORT_FROM_EMAIL,
            'from_name' => SupportTicketReplyMail::SUPPORT_FROM_NAME,
        ]);
    }

    public function show(SupportTicket $supportTicket): JsonResponse
    {
        return response()->json([
            'ticket' => SupportTicketPayload::format($supportTicket),
        ]);
    }

    public function updateStatus(
        Request $request,
        SupportTicket $supportTicket,
        NotificationService $notifications,
    ): JsonResponse {
        $validated = $request->validate([
            'status' => ['required', Rule::in(SupportTicket::STATUSES)],
        ]);

        $nextStatus = $validated['status'];
        $now = now();
        $updates = [
            'status' => $nextStatus,
            'last_activity_at' => $now,
        ];

        if ($nextStatus === SupportTicket::STATUS_IN_REVIEW && $supportTicket->reviewed_at === null) {
            $updates['reviewed_at'] = $now;
        } elseif ($nextStatus === SupportTicket::STATUS_RESOLVED) {
            $updates['resolved_at'] = $supportTicket->resolved_at ?? $now;
            if ($supportTicket->reviewed_at === null) {
                $updates['reviewed_at'] = $now;
            }
        } elseif ($nextStatus === SupportTicket::STATUS_CLOSED) {
            $updates['closed_at'] = $now;
        } elseif ($nextStatus === SupportTicket::STATUS_OPEN) {
            $updates['resolved_at'] = null;
            $updates['closed_at'] = null;
        }

        if ($supportTicket->user_id && $nextStatus !== SupportTicket::STATUS_OPEN) {
            $updates['user_unread'] = true;
        }

        $supportTicket->forceFill($updates)->save();

        if ($supportTicket->user_id && in_array($nextStatus, [SupportTicket::STATUS_IN_REVIEW, SupportTicket::STATUS_RESOLVED], true)) {
            $label = SupportTicketPayload::STATUS_LABELS[$nextStatus] ?? $nextStatus;
            $notifications->notify(
                $supportTicket->user_id,
                NotificationType::SupportReplied,
                "Query #{$supportTicket->ticket_number} marked {$label}",
                "Your AptBot support query status is now {$label}.",
                [
                    'url' => '/settings?tab=support&ticket=' . urlencode((string) $supportTicket->ticket_number),
                    'actor' => $request->user(),
                    'severity' => $nextStatus === SupportTicket::STATUS_RESOLVED ? 'success' : 'info',
                    'group_key' => "support:status:{$supportTicket->id}:{$nextStatus}:" . $now->format('YmdHi'),
                ]
            );
        }

        return response()->json([
            'ticket' => SupportTicketPayload::format($supportTicket->fresh()),
        ]);
    }

    /**
     * Send an official branded reply email directly from `support@aptrun.com` and persist it in the thread.
     */
    public function reply(
        Request $request,
        SupportTicket $supportTicket,
        NotificationService $notifications,
    ): JsonResponse {
        $validated = $request->validate([
            'message' => ['required', 'string', 'min:2', 'max:6000'],
            'subject' => ['nullable', 'string', 'max:200'],
            'status' => ['nullable', Rule::in([SupportTicket::STATUS_REPLIED, SupportTicket::STATUS_RESOLVED])],
            'send_email' => ['nullable', 'boolean'],
        ]);

        $admin = $request->user();
        $now = now();
        $body = trim($validated['message']);
        $nextStatus = $validated['status'] ?? SupportTicket::STATUS_REPLIED;
        $shouldEmail = $validated['send_email'] ?? true;
        $customSubject = trim((string) ($validated['subject'] ?? '')) ?: null;

        $reply = SupportTicketReply::create([
            'support_ticket_id' => $supportTicket->id,
            'user_id' => $admin->id,
            'sender_type' => SupportTicketReply::SENDER_STAFF,
            'sender_name' => 'AptRun Support',
            'sender_email' => SupportTicketReplyMail::SUPPORT_FROM_EMAIL,
            'message' => $body,
            'email_sent' => false,
        ]);

        $supportTicket->forceFill([
            'status' => $nextStatus,
            'reviewed_at' => $supportTicket->reviewed_at ?? $now,
            'replied_at' => $now,
            'resolved_at' => $nextStatus === SupportTicket::STATUS_RESOLVED ? ($supportTicket->resolved_at ?? $now) : $supportTicket->resolved_at,
            'last_activity_at' => $now,
            'replied_by_id' => $admin->id,
            'user_unread' => true,
        ])->save();

        $emailSent = false;
        $emailError = null;
        if ($shouldEmail && filter_var($supportTicket->email, FILTER_VALIDATE_EMAIL)) {
            try {
                Mail::to($supportTicket->email, $supportTicket->name)->send(
                    new SupportTicketReplyMail($supportTicket->fresh(), $body, $admin->name, $customSubject)
                );
                $emailSent = true;
                $reply->forceFill([
                    'email_sent' => true,
                    'email_sent_at' => $now,
                ])->save();
            } catch (\Throwable $e) {
                $emailError = $e->getMessage();
                Log::error('SuperAdmin Support reply mail failed: ' . $e->getMessage(), [
                    'ticket_id' => $supportTicket->id,
                    'ticket_number' => $supportTicket->ticket_number,
                ]);
            }
        }

        if ($supportTicket->user_id) {
            $notifications->notify(
                $supportTicket->user_id,
                NotificationType::SupportReplied,
                "Reply from AptRun Support (#{$supportTicket->ticket_number})",
                Str::limit($body, 140),
                [
                    'url' => '/settings?tab=support&ticket=' . urlencode((string) $supportTicket->ticket_number),
                    'actor' => $admin,
                    'severity' => 'success',
                    'group_key' => "support:reply:{$reply->id}",
                ]
            );
        }

        return response()->json([
            'success' => true,
            'email_sent' => $emailSent,
            'email_error' => $emailError,
            'from_email' => SupportTicketReplyMail::SUPPORT_FROM_EMAIL,
            'ticket' => SupportTicketPayload::format($supportTicket->fresh()),
        ], 201);
    }

    /**
     * Render exact HTML of the outgoing `support@aptrun.com` reply email for live preview inside SuperAdmin dashboard.
     */
    public function previewEmail(Request $request, SupportTicket $supportTicket): JsonResponse
    {
        $validated = $request->validate([
            'message' => ['nullable', 'string', 'max:6000'],
            'subject' => ['nullable', 'string', 'max:200'],
        ]);

        $draftMessage = trim((string) ($validated['message'] ?? ''));
        if ($draftMessage === '') {
            $draftMessage = "Hi {$supportTicket->name},\n\n[Your reply message will appear right here inside AptRun's official email template.]";
        }

        $mailable = new SupportTicketReplyMail(
            $supportTicket,
            $draftMessage,
            $request->user()?->name,
            trim((string) ($validated['subject'] ?? '')) ?: null,
        );

        $subject = trim((string) ($validated['subject'] ?? '')) ?: "Re: [AptBot Support #{$supportTicket->ticket_number}] {$supportTicket->subject}";

        return response()->json([
            'from' => SupportTicketReplyMail::SUPPORT_FROM_NAME . ' <' . SupportTicketReplyMail::SUPPORT_FROM_EMAIL . '>',
            'to' => "{$supportTicket->name} <{$supportTicket->email}>",
            'subject' => $subject,
            'html' => $mailable->render(),
        ]);
    }
}
