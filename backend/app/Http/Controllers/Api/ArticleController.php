<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\Article;
use App\Models\ArticleRead;
use App\Models\ArticleTopic;
use App\Services\GeminiModuleCoachService;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Validation\Rule;
use RuntimeException;

/**
 * Student-facing (role: user) — read-only access to whatever Mellow Ops has
 * published (see AdminArticleController/AdminArticleTopicController). No
 * scoring, no eligibility gate — every student on the platform sees the
 * same published catalog, unlike Contest/Interview's college/company tiers.
 */
class ArticleController extends Controller
{
    /** Every topic with at least one published article, plus this student's read progress in each. */
    public function topics(Request $request)
    {
        $userId = $request->user()->id;
        $published = fn ($q) => $q->where('status', Article::STATUS_PUBLISHED);

        // Topics with at least one published article. whereHas rather than HAVING on the count alias: HAVING without a GROUP BY works on
        // MySQL but is rejected by SQLite (the test database), which hid this endpoint from every automated check.
        $topics = ArticleTopic::withCount(['articles' => $published])
            ->withSum(['articles as total_reading_minutes' => $published], 'reading_time_minutes')
            ->whereHas('articles', $published)
            ->orderBy('display_order')
            ->get();

        $topicIds = $topics->pluck('id')->all();
        $readsByTopic = $topicIds === []
            ? []
            : DB::table('article_reads')
                ->join('articles', 'articles.id', '=', 'article_reads.article_id')
                ->where('article_reads.user_id', $userId)
                ->where('articles.status', Article::STATUS_PUBLISHED)
                ->whereIn('articles.article_topic_id', $topicIds)
                ->groupBy('articles.article_topic_id')
                ->selectRaw('articles.article_topic_id as topic_id, COUNT(*) as read_count')
                ->pluck('read_count', 'topic_id')
                ->all();

        return response()->json([
            'topics' => $topics->map(fn (ArticleTopic $topic) => [
                ...$topic->toArray(),
                'published_articles_count' => $topic->articles_count,
                'read_count' => (int) ($readsByTopic[$topic->id] ?? 0),
                'total_reading_minutes' => (int) ($topic->total_reading_minutes ?? 0),
            ]),
        ]);
    }

    /** One topic's published articles, in reading order, each flagged with whether this student has read it. */
    public function topicShow(Request $request, ArticleTopic $articleTopic)
    {
        $userId = $request->user()->id;

        $articles = $articleTopic->articles()
            ->where('status', Article::STATUS_PUBLISHED)
            ->get(['id', 'title', 'slug', 'excerpt', 'icon', 'display_order', 'reading_time_minutes', 'view_count']);

        $readIds = ArticleRead::where('user_id', $userId)
            ->whereIn('article_id', $articles->pluck('id'))
            ->pluck('article_id')
            ->all();

        return response()->json([
            'topic' => $articleTopic,
            'articles' => $articles->map(fn (Article $a) => [
                ...$a->toArray(),
                'is_read' => in_array($a->id, $readIds, true),
            ]),
        ]);
    }

    /** Full article content plus adjacency for the reader's Prev/Next navigation. */
    public function show(Request $request, Article $article)
    {
        abort_unless($article->isPublished(), 404);

        $article->increment('view_count');

        $userId = $request->user()->id;
        $isRead = ArticleRead::where('article_id', $article->id)->where('user_id', $userId)->exists();

        $adjacent = fn (?Article $a) => $a ? ['title' => $a->title, 'slug' => $a->slug, 'icon' => $a->icon] : null;

        return response()->json([
            'article' => [
                ...$article->fresh()->load('articleTopic:id,name,slug,color,icon', 'createdBy:id,name')->toArray(),
                'is_read' => $isRead,
            ],
            'previous' => $adjacent($article->previousInTopic()),
            'next' => $adjacent($article->nextInTopic()),
        ]);
    }

    public function markRead(Request $request, Article $article)
    {
        abort_unless($article->isPublished(), 404);

        ArticleRead::firstOrCreate(
            ['article_id' => $article->id, 'user_id' => $request->user()->id],
            ['read_at' => now()]
        );

        return response()->json(['message' => 'Marked as read.']);
    }

    public function aiCompanion(Request $request, Article $article, GeminiModuleCoachService $coach)
    {
        abort_unless($article->isPublished(), 404);

        $validated = $request->validate([
            'action' => ['required', Rule::in(['summary', 'eli5', 'quiz', 'ask'])],
            'question' => ['required_if:action,ask', 'nullable', 'string', 'min:3', 'max:300'],
        ]);

        try {
            return response()->json(
                $coach->articleCompanion(
                    $article->title,
                    (string) $article->content,
                    $validated['action'],
                    $validated['question'] ?? null,
                )
            );
        } catch (RuntimeException $e) {
            return response()->json(['message' => $e->getMessage()], 422);
        }
    }
}
