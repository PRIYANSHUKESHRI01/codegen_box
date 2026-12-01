<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\BlogCategory;
use App\Models\BlogPost;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Http\Response;
use Illuminate\Support\Facades\Cache;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Storage;
use Symfony\Component\HttpFoundation\BinaryFileResponse;

/**
 * Unauthenticated SEO-friendly public endpoints for the AptRun Blog (`/blog`).
 * Exposes published posts, categories, related posts, XML sitemap, RSS feed,
 * and throttled engagement counters — never drafts, internal notes, or emails.
 */
class PublicBlogController extends Controller
{
    public function index(Request $request): JsonResponse
    {
        $categorySlug = trim((string) $request->query('category', ''));
        $tag = trim((string) $request->query('tag', ''));
        $search = trim((string) $request->query('search', ''));
        $perPage = min(max((int) $request->query('per_page', 9), 1), 24);

        $categories = Cache::remember('public:blog:categories:v1', now()->addMinutes(10), function () {
            return BlogCategory::query()
                ->where('is_active', true)
                ->withCount(['posts as published_count' => fn ($q) => $q->published()])
                ->orderBy('display_order')
                ->orderBy('name')
                ->get(['id', 'name', 'slug', 'description', 'color', 'display_order']);
        });

        $featured = null;
        if ($categorySlug === '' && $tag === '' && $search === '' && (int) $request->query('page', 1) === 1) {
            $featuredModel = BlogPost::published()
                ->where('is_featured', true)
                ->with(['category:id,name,slug,color', 'author:id,name,handle'])
                ->latest('published_at')
                ->first()
                ?? BlogPost::published()
                    ->with(['category:id,name,slug,color', 'author:id,name,handle'])
                    ->latest('published_at')
                    ->first();

            if ($featuredModel !== null) {
                $featured = $featuredModel->makeHidden('content');
            }
        }

        $query = BlogPost::published()
            ->with(['category:id,name,slug,color', 'author:id,name,handle'])
            ->orderByDesc('is_featured')
            ->orderByDesc('published_at');

        if ($categorySlug !== '') {
            $query->whereHas('category', fn ($q) => $q->where('slug', $categorySlug));
        }

        if ($tag !== '') {
            $query->whereJsonContains('tags', $tag);
        }

        if ($search !== '') {
            $like = '%' . str_replace(['\\', '%', '_'], ['\\\\', '\\%', '\\_'], $search) . '%';
            $query->where(function ($q) use ($like) {
                $q->where('title', 'like', $like)
                    ->orWhere('excerpt', 'like', $like)
                    ->orWhere('seo_keywords', 'like', $like);
            });
        }

        $paginated = $query->paginate($perPage);
        $paginated->getCollection()->each->makeHidden('content');

        $popularTags = BlogPost::published()
            ->whereNotNull('tags')
            ->latest('published_at')
            ->limit(30)
            ->pluck('tags')
            ->flatten()
            ->filter(fn ($t) => is_string($t) && trim($t) !== '')
            ->countBy()
            ->sortDesc()
            ->keys()
            ->take(12)
            ->values();

        return $this->cacheablePublicJson($request, [
            'categories' => $categories,
            'featured' => $featured,
            'posts' => $paginated,
            'popular_tags' => $popularTags,
        ], 120);
    }

    public function show(Request $request, string $slug): JsonResponse
    {
        $build = function () use ($slug): ?array {
            $post = BlogPost::published()
                ->where('slug', $slug)
                ->with(['category:id,name,slug,color', 'author:id,name,handle'])
                ->first();

            if ($post === null) {
                return null;
            }

            $related = BlogPost::published()
                ->where('category_id', $post->category_id)
                ->where('id', '!=', $post->id)
                ->with(['category:id,name,slug,color', 'author:id,name,handle'])
                ->latest('published_at')
                ->limit(3)
                ->get()
                ->each->makeHidden('content');

            $adjacentBase = fn (string $op, string $dir) => BlogPost::published()
                ->where('published_at', $op, $post->published_at)
                ->where('id', '!=', $post->id)
                ->orderBy('published_at', $dir)
                ->first(['id', 'title', 'slug', 'reading_time_minutes', 'published_at']);

            return [
                'post' => $post->toArray(),
                'related' => $related->values()->all(),
                'previous' => $adjacentBase('<', 'desc')?->toArray(),
                'next' => $adjacentBase('>', 'asc')?->toArray(),
            ];
        };

        $payload = app()->runningUnitTests()
            ? $build()
            : Cache::remember("public:blog:post:{$slug}", now()->addMinutes(5), $build);

        if ($payload === null) {
            return response()->json(['message' => 'Blog post not found.'], 404);
        }

        return $this->cacheablePublicJson($request, $payload, 120);
    }

    public function trackEngagement(Request $request, string $slug): JsonResponse
    {
        $validated = $request->validate([
            'action' => ['required', 'string', 'in:view,share'],
        ]);

        $column = $validated['action'] === 'share' ? 'shares_count' : 'views_count';
        $updated = DB::table('blog_posts')
            ->where('slug', $slug)
            ->where('status', BlogPost::STATUS_PUBLISHED)
            ->increment($column);

        if ($updated === 0) {
            return response()->json(['message' => 'Blog post not found.'], 404);
        }

        return response()->json(['ok' => true]);
    }

    public function sitemap(): Response
    {
        $xml = Cache::remember('public:blog:sitemap:v1', now()->addMinutes(15), function () {
            $baseUrl = rtrim((string) (config('app.frontend_url') ?: 'https://aptrun.com'), '/');
            $posts = BlogPost::published()
                ->orderByDesc('published_at')
                ->get(['slug', 'updated_at', 'published_at']);

            $urls = [];
            $urls[] = sprintf(
                "<url><loc>%s/blog</loc><changefreq>daily</changefreq><priority>0.9</priority></url>",
                e($baseUrl)
            );

            foreach ($posts as $post) {
                $lastmod = ($post->updated_at ?? $post->published_at ?? now())->toAtomString();
                $urls[] = sprintf(
                    "<url><loc>%s/blog/post?slug=%s</loc><lastmod>%s</lastmod><changefreq>weekly</changefreq><priority>0.8</priority></url>",
                    e($baseUrl),
                    e($post->slug),
                    e($lastmod)
                );
            }

            return '<?xml version="1.0" encoding="UTF-8"?>' . "\n"
                . '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">' . "\n"
                . implode("\n", $urls) . "\n"
                . '</urlset>';
        });

        return response($xml, 200, [
            'Content-Type' => 'application/xml; charset=UTF-8',
            'Cache-Control' => 'public, max-age=600, s-maxage=1200',
        ]);
    }

    public function rss(): Response
    {
        $xml = Cache::remember('public:blog:rss:v1', now()->addMinutes(15), function () {
            $baseUrl = rtrim((string) (config('app.frontend_url') ?: 'https://aptrun.com'), '/');
            $posts = BlogPost::published()
                ->with('category:id,name')
                ->latest('published_at')
                ->limit(25)
                ->get(['id', 'category_id', 'title', 'slug', 'excerpt', 'published_at']);

            $items = [];
            foreach ($posts as $post) {
                $link = $baseUrl . '/blog/post?slug=' . $post->slug;
                $pubDate = ($post->published_at ?? now())->toRfc2822String();
                $categoryTag = $post->category ? '<category>' . e($post->category->name) . '</category>' : '';
                $items[] = sprintf(
                    "<item><title>%s</title><link>%s</link><guid isPermaLink=\"true\">%s</guid><pubDate>%s</pubDate>%s<description><![CDATA[%s]]></description></item>",
                    e($post->title),
                    e($link),
                    e($link),
                    e($pubDate),
                    $categoryTag,
                    str_replace(']]>', ']]]]><![CDATA[>', $post->excerpt)
                );
            }

            return '<?xml version="1.0" encoding="UTF-8"?>' . "\n"
                . '<rss version="2.0"><channel>'
                . '<title>AptRun Engineering &amp; Placement Blog</title>'
                . '<link>' . e($baseUrl . '/blog') . '</link>'
                . '<description>Campus placement blueprints, DSA strategies, Core prep, and AI interview insights from AptRun.</description>'
                . implode("\n", $items)
                . '</channel></rss>';
        });

        return response($xml, 200, [
            'Content-Type' => 'application/rss+xml; charset=UTF-8',
            'Cache-Control' => 'public, max-age=600, s-maxage=1200',
        ]);
    }

    public function media(string $filename): BinaryFileResponse
    {
        if (preg_match('/^[A-Za-z0-9._-]+$/', $filename) !== 1) {
            abort(404);
        }

        $relativePath = "blog-media/{$filename}";
        if (! Storage::disk('public')->exists($relativePath)) {
            abort(404);
        }

        return response()->file(Storage::disk('public')->path($relativePath), [
            'Cache-Control' => 'public, max-age=31536000, immutable',
        ]);
    }

    private function cacheablePublicJson(Request $request, array $payload, int $maxAgeSeconds): JsonResponse
    {
        $response = response()->json($payload);
        $response->setEtag(md5((string) $response->getContent()));
        $response->setPublic();
        $response->setMaxAge($maxAgeSeconds);
        $response->setSharedMaxAge($maxAgeSeconds * 2);
        $response->isNotModified($request);

        return $response;
    }
}
