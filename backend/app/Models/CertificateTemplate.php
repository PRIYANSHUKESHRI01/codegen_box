<?php

namespace App\Models;

use App\Services\Vault\CuratedCatalog;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\HasMany;
use Illuminate\Support\Facades\Cache;

class CertificateTemplate extends Model
{
    public const CACHE_KEY = 'superadmin:certificate_templates:v1';

    public static function flushCache(): void
    {
        Cache::forget(self::CACHE_KEY);
    }
    protected $fillable = [
        'slug',
        'name',
        'category',
        'icon',
        'badge_color',
        'requires_tech_stack',
        'tech_stack_label',
        'tech_stack_source',
        'tech_stack_options',
        'title_template',
        'program_template',
        'description_template',
        'default_grade_or_score',
        'milestone_key_prefix',
        'is_active',
        'sort_order',
    ];

    protected function casts(): array
    {
        return [
            'requires_tech_stack' => 'boolean',
            'tech_stack_options' => 'array',
            'is_active' => 'boolean',
            'sort_order' => 'integer',
        ];
    }

    public function certificates(): HasMany
    {
        return $this->hasMany(Certificate::class, 'template_id');
    }

    /**
     * Resolve available tech stack / track options for this achievement template.
     *
     * @return list<array{key: string, label: string, group?: string}>
     */
    public function resolveTechStacks(?CuratedCatalog $catalog = null): array
    {
        $items = [];
        $seen = [];

        $addOption = static function (string $key, string $label, ?string $group = null) use (&$items, &$seen): void {
            $norm = strtolower(trim($label));
            if ($norm === '' || isset($seen[$norm])) {
                return;
            }
            $seen[$norm] = true;
            $entry = ['key' => $key, 'label' => trim($label)];
            if ($group !== null && $group !== '') {
                $entry['group'] = $group;
            }
            $items[] = $entry;
        };

        // Custom / featured options first so popular choices like ReactJS appear right at the top
        foreach ($this->tech_stack_options ?? [] as $opt) {
            if (is_string($opt) && trim($opt) !== '') {
                $slug = strtolower((string) preg_replace('/[^a-z0-9]+/i', '_', trim($opt)));
                $addOption(trim($slug, '_'), trim($opt), 'Popular');
            }
        }

        if ($this->tech_stack_source === 'vault_catalog') {
            $catalog ??= app(CuratedCatalog::class);
            foreach ($catalog->summaryRoles() as $role) {
                $roleTitle = (string) ($role['title'] ?? 'Vault Domain');
                foreach (($role['stacks'] ?? []) as $stackKey => $stack) {
                    $stackName = (string) ($stack['name'] ?? $stackKey);
                    $addOption((string) $stackKey, $stackName, $roleTitle);
                }
            }
        }

        return $items;
    }

    /**
     * Render title, program_name, description, and grade_or_score for a selected tech stack.
     *
     * @return array{title: string, program_name: ?string, description: ?string, grade_or_score: ?string}
     */
    public function renderFields(
        ?string $techStack = null,
        ?string $gradeOverride = null,
        ?string $programOverride = null,
        ?string $descriptionOverride = null,
    ): array {
        $stack = trim((string) $techStack);
        $replace = static function (?string $tpl) use ($stack): ?string {
            if ($tpl === null || trim($tpl) === '') {
                return null;
            }
            if ($stack !== '') {
                return str_replace('{stack}', $stack, $tpl);
            }

            // Gracefully strip "{stack}" placeholder if no stack was provided
            $cleaned = preg_replace('/\s*[—\-–:]\s*\{stack\}/u', '', $tpl) ?? $tpl;
            $cleaned = str_replace('{stack}', 'General', $cleaned);

            return trim($cleaned);
        };

        $title = $replace($this->title_template) ?? $this->name;
        $program = $programOverride !== null && trim($programOverride) !== ''
            ? trim($programOverride)
            : $replace($this->program_template);
        $description = $descriptionOverride !== null && trim($descriptionOverride) !== ''
            ? trim($descriptionOverride)
            : $replace($this->description_template);
        $grade = $gradeOverride !== null && trim($gradeOverride) !== ''
            ? trim($gradeOverride)
            : $this->default_grade_or_score;

        return [
            'title' => $title,
            'program_name' => $program,
            'description' => $description,
            'grade_or_score' => $grade,
        ];
    }

    /** @return array<string, mixed> */
    public function apiPayload(?CuratedCatalog $catalog = null): array
    {
        return [
            'id' => $this->id,
            'slug' => $this->slug,
            'name' => $this->name,
            'category' => $this->category,
            'category_label' => Certificate::CATEGORIES[$this->category] ?? ucfirst($this->category),
            'icon' => $this->icon,
            'badge_color' => $this->badge_color,
            'requires_tech_stack' => (bool) $this->requires_tech_stack,
            'tech_stack_label' => $this->tech_stack_label,
            'tech_stack_source' => $this->tech_stack_source,
            'tech_stacks' => $this->resolveTechStacks($catalog),
            'title_template' => $this->title_template,
            'program_template' => $this->program_template,
            'description_template' => $this->description_template,
            'default_grade_or_score' => $this->default_grade_or_score,
            'sort_order' => $this->sort_order,
        ];
    }
}
