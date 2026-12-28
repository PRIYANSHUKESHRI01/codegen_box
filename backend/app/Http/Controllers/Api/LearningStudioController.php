<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\Article;
use App\Models\LearningStudioMessage;
use App\Models\LearningStudioTemplate;
use App\Models\LearningStudioThread;
use App\Models\ListeningLesson;
use App\Models\SpeakingPrompt;
use App\Models\VocabularyWord;
use App\Services\GeminiKeyRotationService;
use App\Services\GeminiStudyStudioService;
use Database\Seeders\LearningStudioTemplateSeeder;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;
use Illuminate\Validation\Rule;
use RuntimeException;

/**
 * Google AI Studio-inspired "AI Study Studio" endpoints for the Learning Centre:
 * templates, persistent threads, live run-setting updates, context injection
 * from other Learning Centre modules, and multi-turn Gemini chat with
 * structured artifacts (flashcards, quizzes, takeaways, follow-ups).
 */
class LearningStudioController extends Controller
{
    /** Free Coder plan receives 5 Study Studio turns to experience the AI workbench before upgrading. */
    private const FREE_PLAN_STUDIO_TURNS = 5;

    private const MODEL_META = [
        'gemini-2.5-flash' => ['label' => 'Gemini 2.5 Flash', 'badge' => 'Fast & Balanced', 'description' => 'Low-latency reasoning & structured study packs'],
        'gemini-2.5-pro' => ['label' => 'Gemini 2.5 Pro', 'badge' => 'Deep Reasoning', 'description' => 'Best for System Design, complex DSA & code review'],
        'gemini-2.5-flash-lite' => ['label' => 'Gemini 2.5 Flash Lite', 'badge' => 'Instant', 'description' => 'Ultra-fast flashcards, quick definitions & drills'],
        'gemini-3-flash-preview' => ['label' => 'Gemini 3 Flash Preview', 'badge' => 'Next-Gen', 'description' => 'Preview frontier reasoning & crisp synthesis'],
    ];

    public function __construct(private readonly GeminiStudyStudioService $studio) {}

    public function index(Request $request)
    {
        $userId = $request->user()->id;

        if (Schema::hasTable('learning_studio_templates')) {
            $templates = LearningStudioTemplate::where('is_active', true)
                ->orderBy('sort_order')
                ->orderBy('id')
                ->get();

            if ($templates->isEmpty()) {
                (new LearningStudioTemplateSeeder)->run();
                $templates = LearningStudioTemplate::where('is_active', true)
                    ->orderBy('sort_order')
                    ->orderBy('id')
                    ->get();
            }
        } else {
            $templates = collect((new LearningStudioTemplateSeeder)->templates())
                ->values()
                ->map(fn (array $tpl, int $idx) => [
                    'id' => $idx + 1,
                    ...$tpl,
                    'is_active' => true,
                    'sort_order' => $idx,
                ]);
        }

        $threads = Schema::hasTable('learning_studio_threads')
            ? LearningStudioThread::where('user_id', $userId)
                ->withCount('messages')
                ->orderByDesc('pinned')
                ->orderByDesc('last_message_at')
                ->orderByDesc('id')
                ->limit(30)
                ->get()
            : collect();

        $models = [];
        foreach (GeminiKeyRotationService::modelChain() as $id) {
            $meta = self::MODEL_META[$id] ?? ['label' => $id, 'badge' => 'Gemini', 'description' => 'Gemini generative model'];
            $models[] = ['id' => $id, ...$meta];
        }

        return response()->json([
            'templates' => $templates,
            'threads' => $threads->map(fn (LearningStudioThread $t) => $this->threadSummary($t))->values(),
            'models' => $models,
            'studio_ready' => Schema::hasTable('learning_studio_threads') && Schema::hasTable('learning_studio_messages'),
        ]);
    }

    public function createThread(Request $request)
    {
        if (! Schema::hasTable('learning_studio_threads')) {
            return response()->json([
                'message' => 'Study Lab storage is not initialized yet. Please run database migrations and try again.',
            ], 503);
        }
        $validated = $request->validate([
            'template_slug' => ['nullable', 'string', 'max:64'],
            'title' => ['nullable', 'string', 'max:120'],
            'mode' => ['nullable', Rule::in(LearningStudioThread::MODES)],
            'model' => ['nullable', 'string', 'max:64'],
            'thinking_level' => ['nullable', Rule::in(LearningStudioThread::THINKING_LEVELS)],
            'temperature' => ['nullable', 'numeric', 'min:0', 'max:1.5'],
            'response_style' => ['nullable', Rule::in(LearningStudioThread::RESPONSE_STYLES)],
            'system_instruction' => ['nullable', 'string', 'max:1500'],
            'context_type' => ['nullable', Rule::in(['article', 'speaking', 'listening', 'vocabulary', 'custom'])],
            'context_ref_id' => ['nullable', 'integer', 'min:1'],
            'context_title' => ['nullable', 'string', 'max:140'],
            'context_excerpt' => ['nullable', 'string', 'max:3500'],
        ]);

        $template = (! empty($validated['template_slug']) && Schema::hasTable('learning_studio_templates'))
            ? LearningStudioTemplate::where('slug', $validated['template_slug'])->where('is_active', true)->first()
            : null;

        $context = $this->resolveContext(
            $request->user()->id,
            $validated['context_type'] ?? null,
            $validated['context_ref_id'] ?? null,
            $validated['context_title'] ?? null,
            $validated['context_excerpt'] ?? null,
        );

        $requestedModel = $validated['model'] ?? $template?->default_model ?? GeminiKeyRotationService::modelChain()[0];
        $model = GeminiKeyRotationService::isAllowedModel($requestedModel)
            ? $requestedModel
            : GeminiKeyRotationService::modelChain()[0];

        $thread = LearningStudioThread::create([
            'user_id' => $request->user()->id,
            'template_slug' => $template?->slug,
            'title' => $validated['title'] ?? ($context['title'] ? 'Study: '.$context['title'] : ($template?->title ?? 'New AI Study Session')),
            'mode' => $validated['mode'] ?? $template?->mode ?? 'socratic',
            'model' => $model,
            'thinking_level' => $validated['thinking_level'] ?? $template?->default_thinking_level ?? 'medium',
            'temperature' => $validated['temperature'] ?? $template?->default_temperature ?? 0.70,
            'response_style' => $validated['response_style'] ?? 'guided',
            'system_instruction' => $validated['system_instruction'] ?? $template?->system_instruction,
            'context_type' => $context['type'],
            'context_ref_id' => $context['ref_id'],
            'context_title' => $context['title'],
            'context_excerpt' => $context['excerpt'],
            'last_message_at' => now(),
        ]);

        return response()->json([
            'thread' => $this->threadDetail($thread),
        ], 201);
    }

    public function showThread(Request $request, LearningStudioThread $thread)
    {
        abort_unless($thread->user_id === $request->user()->id, 404);

        return response()->json([
            'thread' => $this->threadDetail($thread),
        ]);
    }

    public function updateThread(Request $request, LearningStudioThread $thread)
    {
        abort_unless($thread->user_id === $request->user()->id, 404);

        $validated = $request->validate([
            'title' => ['sometimes', 'string', 'min:1', 'max:120'],
            'mode' => ['sometimes', Rule::in(LearningStudioThread::MODES)],
            'model' => ['sometimes', 'string', 'max:64'],
            'thinking_level' => ['sometimes', Rule::in(LearningStudioThread::THINKING_LEVELS)],
            'temperature' => ['sometimes', 'numeric', 'min:0', 'max:1.5'],
            'response_style' => ['sometimes', Rule::in(LearningStudioThread::RESPONSE_STYLES)],
            'system_instruction' => ['sometimes', 'nullable', 'string', 'max:1500'],
            'pinned' => ['sometimes', 'boolean'],
        ]);

        if (isset($validated['model']) && ! GeminiKeyRotationService::isAllowedModel($validated['model'])) {
            return response()->json(['message' => 'Unsupported Gemini model selected.'], 422);
        }

        $thread->update($validated);

        return response()->json([
            'thread' => $this->threadDetail($thread->fresh()),
        ]);
    }

    public function deleteThread(Request $request, LearningStudioThread $thread)
    {
        abort_unless($thread->user_id === $request->user()->id, 404);

        $thread->delete();

        return response()->json(['deleted' => true]);
    }

    public function sendMessage(Request $request, LearningStudioThread $thread)
    {
        if (! Schema::hasTable('learning_studio_messages')) {
            return response()->json([
                'message' => 'Study Lab storage is not initialized yet. Please run database migrations and try again.',
            ], 503);
        }

        abort_unless($thread->user_id === $request->user()->id, 404);

        $this->assertStudioQuota($request);

        $validated = $request->validate([
            'message' => ['required', 'string', 'min:1', 'max:4000'],
        ]);

        $userText = trim($validated['message']);
        $history = $thread->messages()->get();

        try {
            $reply = $this->studio->chat($thread, $history, $userText);
        } catch (RuntimeException $e) {
            return response()->json(['message' => $e->getMessage()], 422);
        }

        [$userMsg, $modelMsg] = DB::transaction(function () use ($thread, $userText, $reply, $history) {
            $u = LearningStudioMessage::create([
                'thread_id' => $thread->id,
                'role' => 'user',
                'content' => $userText,
            ]);

            $m = LearningStudioMessage::create([
                'thread_id' => $thread->id,
                'role' => 'model',
                'content' => $reply['content'],
                'structured_payload' => $reply['structured_payload'],
                'model_used' => $reply['model_used'],
                'thinking_summary' => $reply['thinking_summary'],
                'input_tokens' => $reply['input_tokens'],
                'output_tokens' => $reply['output_tokens'],
                'latency_ms' => $reply['latency_ms'],
            ]);

            $updates = ['last_message_at' => now()];
            if ($history->isEmpty() && str_starts_with($thread->title, 'New AI Study Session')) {
                $updates['title'] = mb_substr(preg_replace('/\s+/', ' ', $userText) ?? $userText, 0, 72);
            }
            $thread->update($updates);

            return [$u, $m];
        });

        return response()->json([
            'thread' => $this->threadSummary($thread->fresh()->loadCount('messages')),
            'user_message' => $userMsg,
            'model_message' => $modelMsg,
        ], 201);
    }

    private function assertStudioQuota(Request $request): void
    {
        $entitlements = $request->user()->effectiveEntitlements();
        $trialUses = $entitlements['feature_trial_uses'];

        if ($trialUses !== null) {
            $used = LearningStudioMessage::whereHas('thread', fn ($q) => $q->where('user_id', $request->user()->id))
                ->where('role', 'user')
                ->count();

            abort_if(
                $used >= self::FREE_PLAN_STUDIO_TURNS * max(1, (int) $trialUses),
                402,
                'You have used your free AI Study Studio turns on the Coder plan. Upgrade to Expert for unlimited Gemini study sessions.'
            );
        }

        $dailyLimit = $entitlements['max_learning_centre_ai_attempts_per_day'];
        if ($dailyLimit !== null) {
            $usedToday = LearningStudioMessage::whereHas('thread', fn ($q) => $q->where('user_id', $request->user()->id))
                ->where('role', 'user')
                ->whereDate('created_at', today())
                ->count();

            abort_if(
                $usedToday >= $dailyLimit,
                402,
                "You've reached today's AI Study Studio limit ({$dailyLimit}) on your plan."
            );
        }
    }

    /** @return array{type:?string, ref_id:?int, title:?string, excerpt:?string} */
    private function resolveContext(int $userId, ?string $type, ?int $refId, ?string $title, ?string $excerpt): array
    {
        if ($type === 'article' && $refId) {
            $article = Article::where('id', $refId)->where('status', Article::STATUS_PUBLISHED)->first();
            if ($article) {
                return [
                    'type' => 'article',
                    'ref_id' => $article->id,
                    'title' => mb_substr($article->title, 0, 140),
                    'excerpt' => mb_substr(strip_tags((string) $article->content), 0, 3500),
                ];
            }
        }

        if ($type === 'speaking' && $refId) {
            $prompt = SpeakingPrompt::visibleTo($userId)->find($refId);
            if ($prompt) {
                return [
                    'type' => 'speaking',
                    'ref_id' => $prompt->id,
                    'title' => mb_substr($prompt->title, 0, 140),
                    'excerpt' => mb_substr($prompt->passage_text, 0, 3500),
                ];
            }
        }

        if ($type === 'listening' && $refId) {
            $lesson = ListeningLesson::visibleTo($userId)->find($refId);
            if ($lesson) {
                return [
                    'type' => 'listening',
                    'ref_id' => $lesson->id,
                    'title' => mb_substr($lesson->title, 0, 140),
                    'excerpt' => mb_substr($lesson->passage_text, 0, 3500),
                ];
            }
        }

        if ($type === 'vocabulary' && $refId) {
            $word = VocabularyWord::visibleTo($userId)->find($refId);
            if ($word) {
                return [
                    'type' => 'vocabulary',
                    'ref_id' => $word->id,
                    'title' => $word->word,
                    'excerpt' => "Word: {$word->word} ({$word->part_of_speech})\nMeaning: {$word->meaning}\nExample: {$word->example}",
                ];
            }
        }

        return [
            'type' => $type,
            'ref_id' => $refId,
            'title' => $title ? mb_substr(trim($title), 0, 140) : null,
            'excerpt' => $excerpt ? mb_substr(trim($excerpt), 0, 3500) : null,
        ];
    }

    private function threadSummary(LearningStudioThread $t): array
    {
        return [
            'id' => $t->id,
            'template_slug' => $t->template_slug,
            'title' => $t->title,
            'mode' => $t->mode,
            'model' => $t->model,
            'thinking_level' => $t->thinking_level,
            'temperature' => (float) $t->temperature,
            'response_style' => $t->response_style,
            'context_type' => $t->context_type,
            'context_title' => $t->context_title,
            'pinned' => (bool) $t->pinned,
            'messages_count' => (int) ($t->messages_count ?? $t->messages()->count()),
            'last_message_at' => $t->last_message_at?->toIso8601String(),
        ];
    }

    private function threadDetail(LearningStudioThread $t): array
    {
        return [
            ...$this->threadSummary($t),
            'system_instruction' => $t->system_instruction,
            'context_ref_id' => $t->context_ref_id,
            'context_excerpt' => $t->context_excerpt,
            'messages' => $t->messages()->get()->values(),
        ];
    }
}
