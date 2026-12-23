<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\ActivityLog;
use App\Models\BlogCategory;
use App\Models\BlogPost;
use App\Models\User;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Storage;
use Illuminate\Support\Str;
use Illuminate\Validation\Rule;

/**
 * Unified Editorial Blog Studio API shared by Superadmin, AptRun Marketing
 * (`blog` / `blog_publish`), and AptRun Staff (`blog` / `blog_publish`).
 *
 * Governance model:
 * - Authors with `blog` create/edit drafts and submit posts for editorial review (`pending_review`).
 * - Publishers (`blog_publish` or Superadmin) approve/reject submissions, publish directly,
 *   pin featured posts, manage categories, and remove posts.
 */
class EditorialBlogController extends Controller
{
    private function canPublish(User $user): bool
    {
        return $user->canEditPermission(User::PERM_BLOG_PUBLISH);
    }

    public function index(Request $request): JsonResponse
    {
        $user = $request->user();
        $status = trim((string) $request->query('status', ''));
        $categorySlug = trim((string) $request->query('category', ''));
        $search = trim((string) $request->query('search', ''));
        $mineOnly = $request->boolean('mine');

        $query = BlogPost::query()
            ->with([
                'category:id,name,slug,color',
                'author:id,name,email,role',
                'approver:id,name',
            ])
            ->orderByDesc('is_featured')
            ->orderByRaw("CASE WHEN status = 'pending_review' THEN 0 WHEN status = 'draft' THEN 1 WHEN status = 'published' THEN 2 ELSE 3 END")
            ->orderByDesc('updated_at');

        if ($mineOnly) {
            $query->where('author_id', $user->id);
        }

        if ($status !== '' && in_array($status, BlogPost::STATUSES, true)) {
            $query->where('status', $status);
        }

        if ($categorySlug !== '') {
            $query->whereHas('category', fn ($q) => $q->where('slug', $categorySlug));
        }

        if ($search !== '') {
            $like = '%' . str_replace(['\\', '%', '_'], ['\\\\', '\\%', '\\_'], $search) . '%';
            $query->where(function ($q) use ($like) {
                $q->where('title', 'like', $like)
                    ->orWhere('excerpt', 'like', $like)
                    ->orWhere('slug', 'like', $like);
            });
        }

        $posts = $query->paginate(20);
        $posts->getCollection()->each->makeHidden('content');

        $kpiRow = DB::table('blog_posts')
            ->selectRaw('COUNT(*) as total')
            ->selectRaw("SUM(CASE WHEN status = 'published' THEN 1 ELSE 0 END) as published")
            ->selectRaw("SUM(CASE WHEN status = 'pending_review' THEN 1 ELSE 0 END) as pending_review")
            ->selectRaw("SUM(CASE WHEN status = 'draft' THEN 1 ELSE 0 END) as drafts")
            ->selectRaw("COALESCE(SUM(views_count), 0) as total_views")
            ->selectRaw("COALESCE(SUM(shares_count), 0) as total_shares")
            ->first();

        $categories = BlogCategory::query()
            ->withCount('posts')
            ->orderBy('display_order')
            ->orderBy('name')
            ->get();

        return response()->json([
            'kpis' => [
                'total' => (int) ($kpiRow->total ?? 0),
                'published' => (int) ($kpiRow->published ?? 0),
                'pending_review' => (int) ($kpiRow->pending_review ?? 0),
                'drafts' => (int) ($kpiRow->drafts ?? 0),
                'total_views' => (int) ($kpiRow->total_views ?? 0),
                'total_shares' => (int) ($kpiRow->total_shares ?? 0),
            ],
            'posts' => $posts,
            'categories' => $categories,
            'capabilities' => [
                'can_author' => $user->canEditPermission(User::PERM_BLOG) || $this->canPublish($user),
                'can_publish' => $this->canPublish($user),
            ],
        ]);
    }

    public function show(BlogPost $blogPost): JsonResponse
    {
        return response()->json([
            'post' => $blogPost->load(['category:id,name,slug,color', 'author:id,name,email,role', 'approver:id,name']),
        ]);
    }

    public function store(Request $request): JsonResponse
    {
        $user = $request->user();
        $validated = $this->validatePost($request);
        $canPublish = $this->canPublish($user);

        $requestedStatus = $validated['status'] ?? BlogPost::STATUS_DRAFT;
        if (in_array($requestedStatus, [BlogPost::STATUS_PUBLISHED, BlogPost::STATUS_ARCHIVED], true) && ! $canPublish) {
            return response()->json([
                'message' => "Only Superadmin or editors with 'Publish & Moderate Public Blog' permission can publish posts directly. Save as Draft or Submit for Review.",
            ], 403);
        }

        $isFeatured = $canPublish ? (bool) ($validated['is_featured'] ?? false) : false;
        $slugSource = ! empty($validated['slug']) ? $validated['slug'] : $validated['title'];

        $post = BlogPost::create([
            'category_id' => $validated['category_id'],
            'author_id' => $user->id,
            'approved_by' => $requestedStatus === BlogPost::STATUS_PUBLISHED ? $user->id : null,
            'title' => $validated['title'],
            'slug' => BlogPost::uniqueSlug($slugSource),
            'excerpt' => $validated['excerpt'],
            'content' => $validated['content'],
            'cover_image_url' => $validated['cover_image_url'] ?? null,
            'cover_alt' => $validated['cover_alt'] ?? null,
            'status' => $requestedStatus,
            'is_featured' => $isFeatured,
            'tags' => $this->normalizeTags($validated['tags'] ?? []),
            'seo_title' => $validated['seo_title'] ?? null,
            'seo_description' => $validated['seo_description'] ?? null,
            'seo_keywords' => $validated['seo_keywords'] ?? null,
            'canonical_url' => $validated['canonical_url'] ?? null,
            'cta_type' => $validated['cta_type'] ?? 'practice',
            'reading_time_minutes' => BlogPost::estimateReadingTimeMinutes($validated['content']),
            'published_at' => $requestedStatus === BlogPost::STATUS_PUBLISHED ? now() : null,
        ]);

        ActivityLog::record($user, 'Created blog post', 'BlogPost', $post->title, ['slug' => $post->slug, 'status' => $post->status]);

        return response()->json([
            'post' => $post->load(['category:id,name,slug,color', 'author:id,name,email,role', 'approver:id,name']),
        ], 201);
    }

    public function update(Request $request, BlogPost $blogPost): JsonResponse
    {
        $user = $request->user();
        $canPublish = $this->canPublish($user);

        if (! $canPublish && $blogPost->author_id !== $user->id) {
            return response()->json(['message' => 'You can only edit your own blog drafts.'], 403);
        }

        $validated = $this->validatePost($request, $blogPost);
        $targetStatus = $validated['status'] ?? $blogPost->status;

        if (! $canPublish && in_array($targetStatus, [BlogPost::STATUS_PUBLISHED, BlogPost::STATUS_ARCHIVED], true)) {
            return response()->json([
                'message' => "Only Superadmin or editors with 'Publish & Moderate Public Blog' permission can publish or archive posts.",
            ], 403);
        }

        if (! $canPublish) {
            unset($validated['is_featured']);
        }

        if (isset($validated['slug']) && trim($validated['slug']) !== '' && $validated['slug'] !== $blogPost->slug) {
            $validated['slug'] = BlogPost::uniqueSlug($validated['slug'], $blogPost->id);
        } else {
            unset($validated['slug']);
        }

        if (array_key_exists('tags', $validated)) {
            $validated['tags'] = $this->normalizeTags($validated['tags'] ?? []);
        }

        if (array_key_exists('content', $validated)) {
            $validated['reading_time_minutes'] = BlogPost::estimateReadingTimeMinutes($validated['content']);
        }

        $wasPublished = $blogPost->isPublished();
        $willBePublished = $targetStatus === BlogPost::STATUS_PUBLISHED;
        if (! $wasPublished && $willBePublished) {
            $validated['published_at'] = $blogPost->published_at ?? now();
            $validated['approved_by'] = $user->id;
            $validated['review_notes'] = null;
        } elseif ($wasPublished && ! $willBePublished) {
            $validated['published_at'] = null;
        }

        $blogPost->update($validated);

        ActivityLog::record($user, 'Updated blog post', 'BlogPost', $blogPost->title, ['slug' => $blogPost->slug, 'status' => $blogPost->status]);

        return response()->json([
            'post' => $blogPost->fresh()->load(['category:id,name,slug,color', 'author:id,name,email,role', 'approver:id,name']),
        ]);
    }

    public function submitReview(Request $request, BlogPost $blogPost): JsonResponse
    {
        $user = $request->user();
        if (! $this->canPublish($user) && $blogPost->author_id !== $user->id) {
            return response()->json(['message' => 'You can only submit your own blog posts for review.'], 403);
        }

        $blogPost->update([
            'status' => BlogPost::STATUS_PENDING_REVIEW,
            'review_notes' => null,
        ]);

        ActivityLog::record($user, 'Submitted blog post for review', 'BlogPost', $blogPost->title, ['slug' => $blogPost->slug]);

        return response()->json([
            'post' => $blogPost->fresh()->load(['category:id,name,slug,color', 'author:id,name,email,role', 'approver:id,name']),
        ]);
    }

    public function approve(Request $request, BlogPost $blogPost): JsonResponse
    {
        $user = $request->user();
        if (! $this->canPublish($user)) {
            return response()->json(['message' => 'Publish permission required to approve blog posts.'], 403);
        }

        $blogPost->update([
            'status' => BlogPost::STATUS_PUBLISHED,
            'approved_by' => $user->id,
            'published_at' => $blogPost->published_at ?? now(),
            'review_notes' => null,
        ]);

        ActivityLog::record($user, 'Approved and published blog post', 'BlogPost', $blogPost->title, ['slug' => $blogPost->slug]);

        return response()->json([
            'post' => $blogPost->fresh()->load(['category:id,name,slug,color', 'author:id,name,email,role', 'approver:id,name']),
        ]);
    }

    public function reject(Request $request, BlogPost $blogPost): JsonResponse
    {
        $user = $request->user();
        if (! $this->canPublish($user)) {
            return response()->json(['message' => 'Publish permission required to return blog posts.'], 403);
        }

        $validated = $request->validate([
            'review_notes' => ['required', 'string', 'min:3', 'max:1000'],
        ]);

        $blogPost->update([
            'status' => BlogPost::STATUS_DRAFT,
            'published_at' => null,
            'review_notes' => $validated['review_notes'],
        ]);

        ActivityLog::record($user, 'Returned blog post with review notes', 'BlogPost', $blogPost->title, ['slug' => $blogPost->slug]);

        return response()->json([
            'post' => $blogPost->fresh()->load(['category:id,name,slug,color', 'author:id,name,email,role', 'approver:id,name']),
        ]);
    }

    public function toggleFeatured(Request $request, BlogPost $blogPost): JsonResponse
    {
        $user = $request->user();
        if (! $this->canPublish($user)) {
            return response()->json(['message' => 'Publish permission required to feature posts.'], 403);
        }

        $blogPost->update(['is_featured' => ! $blogPost->is_featured]);

        return response()->json([
            'post' => $blogPost->fresh()->load(['category:id,name,slug,color', 'author:id,name,email,role', 'approver:id,name']),
        ]);
    }

    public function destroy(Request $request, BlogPost $blogPost): JsonResponse
    {
        $user = $request->user();
        $canPublish = $this->canPublish($user);

        if (! $canPublish && ($blogPost->author_id !== $user->id || $blogPost->isPublished())) {
            return response()->json(['message' => 'You can only delete your own unpublished drafts.'], 403);
        }

        $title = $blogPost->title;
        $blogPost->delete();
        ActivityLog::record($user, 'Deleted blog post', 'BlogPost', $title);

        return response()->json(['message' => 'Blog post deleted.']);
    }

    public function categories(): JsonResponse
    {
        return response()->json([
            'categories' => BlogCategory::query()
                ->withCount('posts')
                ->orderBy('display_order')
                ->orderBy('name')
                ->get(),
        ]);
    }

    public function storeCategory(Request $request): JsonResponse
    {
        if (! $this->canPublish($request->user())) {
            return response()->json(['message' => 'Publish permission required to create blog categories.'], 403);
        }

        $validated = $request->validate([
            'name' => ['required', 'string', 'max:120'],
            'description' => ['nullable', 'string', 'max:500'],
            'color' => ['nullable', Rule::in(BlogCategory::COLORS)],
            'display_order' => ['nullable', 'integer', 'min:0'],
        ]);

        $category = BlogCategory::create([
            'name' => $validated['name'],
            'slug' => BlogCategory::uniqueSlug($validated['name']),
            'description' => $validated['description'] ?? null,
            'color' => $validated['color'] ?? 'indigo',
            'display_order' => $validated['display_order'] ?? 0,
            'is_active' => true,
        ]);

        return response()->json(['category' => $category->loadCount('posts')], 201);
    }

    public function destroyCategory(Request $request, BlogCategory $blogCategory): JsonResponse
    {
        if (! $this->canPublish($request->user())) {
            return response()->json(['message' => 'Publish permission required to delete blog categories.'], 403);
        }

        if ($blogCategory->posts()->exists()) {
            return response()->json(['message' => 'Move or delete posts in this category before deleting it.'], 422);
        }

        $blogCategory->delete();

        return response()->json(['message' => 'Blog category deleted.']);
    }

    /**
     * Direct dashboard upload for blog cover posters and in-article diagrams.
     * Returns public API media URL plus exact pixel dimensions & 16:9 fit check.
     */
    public function uploadMedia(Request $request): JsonResponse
    {
        $validated = $request->validate([
            'image' => ['required', 'image', 'mimes:jpeg,jpg,png,webp', 'max:4096'],
            'kind' => ['nullable', 'string', 'in:cover,inline'],
        ]);

        $file = $validated['image'];
        $dimensions = @getimagesize($file->getRealPath());
        $width = is_array($dimensions) ? (int) $dimensions[0] : null;
        $height = is_array($dimensions) ? (int) $dimensions[1] : null;
        $aspectRatio = ($width && $height && $height > 0) ? round($width / $height, 2) : null;

        // Recommended cover window covers both 16:9 (1.78) and OG 1200x630 (1.90).
        $idealFit = $width !== null && $height !== null
            && $width >= 800
            && $aspectRatio !== null
            && $aspectRatio >= 1.55
            && $aspectRatio <= 2.10;

        $ext = strtolower($file->extension() ?: $file->getClientOriginalExtension() ?: 'png');
        $filename = Str::uuid()->toString() . '.' . $ext;
        $file->storeAs('blog-media', $filename, 'public');

        $url = url('/api/public/blog/media/' . $filename);
        ActivityLog::record($request->user(), 'Uploaded blog image', 'BlogMedia', $filename, [
            'kind' => $validated['kind'] ?? 'cover',
            'width' => $width,
            'height' => $height,
        ]);

        return response()->json([
            'url' => $url,
            'filename' => $filename,
            'width' => $width,
            'height' => $height,
            'aspect_ratio' => $aspectRatio,
            'size_kb' => (int) ceil(($file->getSize() ?: 0) / 1024),
            'ideal_cover_fit' => $idealFit,
        ], 201);
    }

    private function validatePost(Request $request, ?BlogPost $existing = null): array
    {
        $required = $existing === null ? 'required' : 'sometimes';

        return $request->validate([
            'category_id' => [$required, 'integer', 'exists:blog_categories,id'],
            'title' => [$required, 'string', 'min:5', 'max:255'],
            'slug' => ['nullable', 'string', 'max:255'],
            'excerpt' => [$required, 'string', 'min:20', 'max:500'],
            'content' => [$required, 'string', 'min:80'],
            'cover_image_url' => ['nullable', 'string', 'max:500'],
            'cover_alt' => ['nullable', 'string', 'max:255'],
            'status' => [$required, Rule::in(BlogPost::STATUSES)],
            'is_featured' => ['nullable', 'boolean'],
            'tags' => ['nullable', 'array', 'max:10'],
            'tags.*' => ['string', 'max:40'],
            'seo_title' => ['nullable', 'string', 'max:160'],
            'seo_description' => ['nullable', 'string', 'max:320'],
            'seo_keywords' => ['nullable', 'string', 'max:255'],
            'canonical_url' => ['nullable', 'string', 'max:500'],
            'cta_type' => ['nullable', Rule::in(BlogPost::CTA_TYPES)],
        ]);
    }

    private function normalizeTags(array $tags): array
    {
        return array_values(array_unique(array_filter(array_map(
            static fn ($t) => is_string($t) ? trim($t) : '',
            $tags
        ), static fn (string $t) => $t !== '')));
    }
}
