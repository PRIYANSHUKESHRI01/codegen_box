<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Mail\SupportTicketMail;
use App\Models\AptBotFaq;
use App\Models\SupportTicket;
use App\Models\SupportTicketReply;
use App\Support\SupportTicketPayload;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Log;
use Illuminate\Support\Facades\Mail;
use Illuminate\Support\Str;

class AptBotController extends Controller
{
    /**
     * Return grouped active FAQs for AptBot.
     */
    public function index(): JsonResponse
    {
        $faqs = AptBotFaq::active()->orderBy('display_order')->get();

        $grouped = [];
        foreach ($faqs as $faq) {
            if (! isset($grouped[$faq->category])) {
                $grouped[$faq->category] = [
                    'key' => $faq->category,
                    'label' => $faq->category_label,
                    'icon' => $faq->category_icon,
                    'faqs' => [],
                ];
            }
            $grouped[$faq->category]['faqs'][] = [
                'id' => $faq->id,
                'slug' => $faq->slug,
                'question' => $faq->question,
                'answer' => $faq->answer,
                'action_label' => $faq->action_label,
                'action_url' => $faq->action_url,
                'related_slugs' => $faq->related_slugs ?? [],
            ];
        }

        return response()->json([
            'categories' => array_values($grouped),
        ]);
    }

    /**
     * Submit an escalated support ticket from AptBot.
     */
    public function createTicket(Request $request): JsonResponse
    {
        $validated = $request->validate([
            'message' => ['required', 'string', 'min:3', 'max:3000'],
            'name' => ['nullable', 'string', 'max:120'],
            'email' => ['nullable', 'email', 'max:150'],
            'category' => ['nullable', 'string', 'max:80'],
            'subject' => ['nullable', 'string', 'max:200'],
            'metadata' => ['nullable', 'array'],
        ]);

        $user = $request->user('sanctum') ?? $request->user();

        if (! $user) {
            return response()->json([
                'message' => 'Please sign in to your AptRun account to submit a query.',
            ], 401);
        }

        // Automatically fetch authenticated user's real name and email
        $name = trim($user->name);
        $email = trim(strtolower($user->email));
        $category = trim((string) ($validated['category'] ?? 'general_inquiry'));

        $subject = trim((string) ($validated['subject'] ?? ''));
        if ($subject === '') {
            $snippet = Str::limit(trim($validated['message']), 60);
            $subject = "AptBot Query from {$name}: {$snippet}";
        }

        $ticketNumber = 'APT-'.date('Y').'-'.strtoupper(Str::random(5));

        $metadata = array_merge($validated['metadata'] ?? [], [
            'roll_number' => $user->roll_number,
            'graduation_year' => $user->graduation_year,
            'department_id' => $user->department_id,
            'college_id' => $user->college_id,
            'college_name' => $user->college?->name,
        ]);

        $now = now();
        $ticket = SupportTicket::create([
            'ticket_number' => $ticketNumber,
            'user_id' => $user->id,
            'name' => $name,
            'email' => $email,
            'category' => $category,
            'subject' => $subject,
            'message' => trim($validated['message']),
            'status' => SupportTicket::STATUS_OPEN,
            'last_activity_at' => $now,
            'user_unread' => false,
            'metadata' => $metadata,
        ]);

        $this->sendSupportNotificationAfterResponse($ticket, 'AptBot failed sending support ticket email to support@aptrun.com: ');

        return response()->json([
            'success' => true,
            'ticket_number' => $ticket->ticket_number,
            'ticket' => SupportTicketPayload::format($ticket),
            'message' => 'Your query has been submitted. Our support team has been notified and will review your request.',
        ], 201);
    }

    /**
     * List all support queries submitted by the authenticated user (matched by user_id or email) in real time.
     */
    public function myTickets(Request $request): JsonResponse
    {
        $user = $request->user();
        $email = strtolower(trim((string) $user->email));

        $tickets = SupportTicket::query()
            ->where(function ($q) use ($user, $email) {
                $q->where('user_id', $user->id);
                if ($email !== '') {
                    $q->orWhere('email', $email);
                }
            })
            ->with(['user.college', 'repliedBy', 'replies'])
            ->orderByRaw('COALESCE(last_activity_at, updated_at, created_at) DESC')
            ->limit(50)
            ->get();

        $counts = [
            'all' => $tickets->count(),
            'total' => $tickets->count(),
            'open' => $tickets->where('status', SupportTicket::STATUS_OPEN)->count(),
            'in_review' => $tickets->where('status', SupportTicket::STATUS_IN_REVIEW)->count(),
            'replied' => $tickets->where('status', SupportTicket::STATUS_REPLIED)->count(),
            'resolved' => $tickets->where('status', SupportTicket::STATUS_RESOLVED)->count(),
            'closed' => $tickets->where('status', SupportTicket::STATUS_CLOSED)->count(),
            'unread' => $tickets->where('user_unread', true)->count(),
        ];

        return response()->json([
            'tickets' => $tickets->map(fn (SupportTicket $t) => SupportTicketPayload::format($t))->values()->all(),
            'counts' => $counts,
        ]);
    }

    /**
     * Mark a student's own ticket update as read.
     */
    public function markRead(Request $request, SupportTicket $supportTicket): JsonResponse
    {
        $this->authorizeOwner($request->user(), $supportTicket);

        if ($supportTicket->user_unread) {
            $supportTicket->forceFill(['user_unread' => false])->save();
        }

        return response()->json([
            'ticket' => SupportTicketPayload::format($supportTicket->fresh()),
        ]);
    }

    /**
     * Post a student follow-up message on an existing query. Re-opens resolved/replied tickets for support review.
     */
    public function replyTicket(Request $request, SupportTicket $supportTicket): JsonResponse
    {
        $user = $request->user();
        $this->authorizeOwner($user, $supportTicket);

        if ($supportTicket->status === SupportTicket::STATUS_CLOSED) {
            return response()->json([
                'message' => 'This ticket is closed. Please submit a new query if you need further help.',
            ], 422);
        }

        $validated = $request->validate([
            'message' => ['required', 'string', 'min:2', 'max:3000'],
        ]);

        $now = now();
        $body = trim($validated['message']);

        SupportTicketReply::create([
            'support_ticket_id' => $supportTicket->id,
            'user_id' => $user->id,
            'sender_type' => SupportTicketReply::SENDER_STUDENT,
            'sender_name' => $user->name,
            'sender_email' => strtolower(trim((string) $user->email)),
            'message' => $body,
            'email_sent' => false,
        ]);

        $nextStatus = in_array($supportTicket->status, [SupportTicket::STATUS_REPLIED, SupportTicket::STATUS_RESOLVED], true)
            ? SupportTicket::STATUS_OPEN
            : $supportTicket->status;

        $supportTicket->forceFill([
            'status' => $nextStatus,
            'resolved_at' => $nextStatus === SupportTicket::STATUS_OPEN ? null : $supportTicket->resolved_at,
            'last_activity_at' => $now,
            'user_unread' => false,
        ])->save();

        $followUpTicket = clone $supportTicket;
        $followUpTicket->subject = "[Student Follow-up] {$supportTicket->subject}";
        $followUpTicket->message = $body;
        $this->sendSupportNotificationAfterResponse($followUpTicket, 'AptBot student follow-up notification email failed: ');

        return response()->json([
            'success' => true,
            'ticket' => SupportTicketPayload::format($supportTicket->fresh()),
        ], 201);
    }

    private function sendSupportNotificationAfterResponse(SupportTicket $ticket, string $logPrefix): void
    {
        $send = static function () use ($ticket, $logPrefix): void {
            try {
                Mail::to(['support@aptrun.com', 'priyanshu@mellowvault.com'])->send(new SupportTicketMail($ticket));
            } catch (\Throwable $e) {
                Log::error($logPrefix.$e->getMessage(), [
                    'ticket_id' => $ticket->id,
                    'ticket_number' => $ticket->ticket_number,
                ]);
            }
        };

        if (app()->runningUnitTests() || Mail::getFacadeRoot() instanceof \Illuminate\Support\Testing\Fakes\MailFake) {
            $send();

            return;
        }

        dispatch($send)->afterResponse();
    }

    private function authorizeOwner($user, SupportTicket $ticket): void
    {
        $ownsById = $ticket->user_id !== null && (int) $ticket->user_id === (int) $user->id;
        $ownsByEmail = $ticket->email && strtolower(trim((string) $ticket->email)) === strtolower(trim((string) $user->email));
        abort_unless($ownsById || $ownsByEmail, 403);
    }
}
