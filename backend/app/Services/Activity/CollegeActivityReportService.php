<?php

namespace App\Services\Activity;

use App\Models\College;
use App\Models\User;
use Dompdf\Dompdf;
use Dompdf\Options;
use Illuminate\Support\Str;

/**
 * Builds and renders AptRun Verified College Activity & Adoption Reports (PDF + CSV)
 * for Superadmins and authorized AptRun Staff.
 */
class CollegeActivityReportService
{
    public function __construct(private readonly CollegeAdoption $adoption) {}

    /**
     * @param  array{q?: ?string, status?: ?string, sort?: ?string}  $filters
     * @return array<string, mixed>
     */
    public function directoryReportData(array $filters, User $actor): array
    {
        $directory = $this->adoption->directory($filters, 1, 1000);
        $rows = $directory['rows'];

        $tpoPasswordSetCampuses = 0;
        $tpoLoggedInCampuses = 0;
        $totalStudents = 0;
        $activatedStudents = 0;
        $everSeenStudents = 0;
        $active7dStudents = 0;
        $totalBatches = 0;
        $totalImported = 0;

        foreach ($rows as $row) {
            $tpos = $row['tpos'] ?? [];
            if (collect($tpos)->contains(fn ($t) => (bool) ($t['has_set_password'] ?? false))) {
                $tpoPasswordSetCampuses++;
            }
            if (collect($tpos)->contains(fn ($t) => (bool) ($t['has_logged_in'] ?? false))) {
                $tpoLoggedInCampuses++;
            }
            $totalStudents += (int) ($row['students']['total'] ?? 0);
            $activatedStudents += (int) ($row['students']['activated'] ?? 0);
            $everSeenStudents += (int) ($row['students']['ever_seen'] ?? 0);
            $active7dStudents += (int) ($row['students']['active_7d'] ?? 0);
            $totalBatches += (int) ($row['imports']['batches'] ?? 0);
            $totalImported += (int) ($row['imports']['successful_rows'] ?? 0);
        }

        $generatedAt = now()->timezone('Asia/Kolkata');
        $meta = $this->verificationMeta('DIR', [
            'count' => count($rows),
            'total_students' => $totalStudents,
            'activated_students' => $activatedStudents,
            'ts' => $generatedAt->toIso8601String(),
        ], $actor, $generatedAt);

        return [
            'meta' => $meta,
            'filters' => [
                'q' => trim((string) ($filters['q'] ?? '')),
                'status' => trim((string) ($filters['status'] ?? 'all')) ?: 'all',
                'sort' => trim((string) ($filters['sort'] ?? 'attention')) ?: 'attention',
            ],
            'counts' => $directory['counts'],
            'totals' => [
                'campuses' => count($rows),
                'tpo_password_set_campuses' => $tpoPasswordSetCampuses,
                'tpo_logged_in_campuses' => $tpoLoggedInCampuses,
                'active_campuses' => (int) ($directory['counts']['active'] ?? 0),
                'needs_followup_campuses' => (int) (($directory['counts']['not_opened'] ?? 0) + ($directory['counts']['tried'] ?? 0) + ($directory['counts']['dormant'] ?? 0)),
                'total_students' => $totalStudents,
                'activated_students' => $activatedStudents,
                'ever_seen_students' => $everSeenStudents,
                'active_7d_students' => $active7dStudents,
                'activation_pct' => $totalStudents > 0 ? (int) round(($activatedStudents / $totalStudents) * 100) : 0,
                'total_batches' => $totalBatches,
                'total_imported' => $totalImported,
            ],
            'rows' => $rows,
        ];
    }

    /**
     * @return array<string, mixed>
     */
    public function collegeReportData(College $college, ?string $role, int $days, User $actor): array
    {
        $detail = $this->adoption->college($college, $role, $days);
        $people = $this->adoption->people($college, $role === 'college_staff' ? null : $role, null, null, 1, 500);

        $accounts = $detail['accounts'] ?? [];
        $tpoAccounts = collect($accounts)->filter(fn ($a) => ($a['user']['role'] ?? null) === User::ROLE_ADMIN_TPO);
        $tpoPasswordSetCount = $tpoAccounts->filter(fn ($a) => (bool) ($a['has_set_password'] ?? ! empty($a['password_set_at'])))->count();
        $tpoLoggedInCount = $tpoAccounts->filter(fn ($a) => (int) ($a['sign_ins'] ?? 0) > 0)->count();

        $students = $detail['students'] ?? ['total' => 0, 'activated' => 0, 'ever_seen' => 0, 'active_7d' => 0];
        $imports = $detail['imports'] ?? [];
        $totalImportedSuccess = collect($imports)->sum(fn ($i) => (int) ($i['successful_rows'] ?? 0));

        $generatedAt = now()->timezone('Asia/Kolkata');
        $meta = $this->verificationMeta('CLG-'.$college->id, [
            'college_id' => $college->id,
            'days' => $days,
            'total_students' => $students['total'],
            'activated' => $students['activated'],
            'ts' => $generatedAt->toIso8601String(),
        ], $actor, $generatedAt);

        return [
            'meta' => $meta,
            'detail' => $detail,
            'people' => $people['rows'] ?? [],
            'people_total' => (int) ($people['total'] ?? 0),
            'summary' => [
                'tpo_total' => $tpoAccounts->count(),
                'tpo_password_set' => $tpoPasswordSetCount,
                'tpo_logged_in' => $tpoLoggedInCount,
                'activation_pct' => ($students['total'] ?? 0) > 0 ? (int) round((($students['activated'] ?? 0) / $students['total']) * 100) : 0,
                'active_7d_pct' => ($students['total'] ?? 0) > 0 ? (int) round((($students['active_7d'] ?? 0) / $students['total']) * 100) : 0,
                'import_batches' => count($imports),
                'imported_students' => $totalImportedSuccess,
            ],
        ];
    }

    public function renderDirectoryPdf(array $data): string
    {
        $html = view('reports.college-activity-directory-pdf', $data)->render();

        return $this->renderDompdf($html, 'landscape', $data['meta']);
    }

    public function renderCollegePdf(array $data): string
    {
        $html = view('reports.college-activity-detail-pdf', $data)->render();

        return $this->renderDompdf($html, 'portrait', $data['meta']);
    }

    public function renderDirectoryCsv(array $data): string
    {
        $out = fopen('php://temp', 'r+');
        fwrite($out, "\xEF\xBB\xBF");
        fputcsv($out, ['AptRun Verified College Activity & Adoption Report']);
        fputcsv($out, ['Verification ID', $data['meta']['ref'], 'Generated At (IST)', $data['meta']['generated_at_label'], 'Generated By', $data['meta']['actor_label']]);
        fputcsv($out, []);
        fputcsv($out, [
            'College ID',
            'College Name',
            'Code',
            'City',
            'TPO Status',
            'Plan',
            'Primary TPO Email(s)',
            'TPO Password Set',
            'TPO Password Set Date',
            'TPO Sign-Ins',
            'Push Mails Sent',
            'Students On File',
            'Students Password Set',
            'Activation %',
            'Students Ever Signed In',
            'Students Active (7d)',
            'CSV Import Batches',
            'CSV Imported Rows',
            'Latest CSV Import',
            'Last College Activity',
            'Online Now',
        ]);

        foreach ($data['rows'] as $row) {
            $tpos = $row['tpos'] ?? [];
            $emails = collect($tpos)->pluck('email')->filter()->implode('; ');
            $pwdSet = collect($tpos)->contains(fn ($t) => (bool) ($t['has_set_password'] ?? false)) ? 'Yes' : 'No';
            $pwdAt = collect($tpos)->pluck('password_set_at')->filter()->first();
            $signIns = collect($tpos)->sum(fn ($t) => (int) ($t['sign_ins'] ?? 0));
            $reminders = collect($tpos)->sum(fn ($t) => (int) ($t['reminder_count'] ?? 0));
            $total = (int) ($row['students']['total'] ?? 0);
            $activated = (int) ($row['students']['activated'] ?? 0);
            $pct = $total > 0 ? round(($activated / $total) * 100, 1).'%' : '0%';
            $plan = $row['plan'] ? ($row['plan']['name'].(! empty($row['plan']['is_demo']) ? ' (Demo)' : '')) : 'No plan';

            fputcsv($out, [
                $row['id'],
                $row['name'],
                $row['code'] ?? '',
                $row['city'] ?? '',
                $row['status_label'] ?? $row['status'],
                $plan,
                $emails ?: 'None',
                $pwdSet,
                $pwdAt ? (string) $pwdAt : '',
                $signIns,
                $reminders,
                $total,
                $activated,
                $pct,
                (int) ($row['students']['ever_seen'] ?? 0),
                (int) ($row['students']['active_7d'] ?? 0),
                (int) ($row['imports']['batches'] ?? 0),
                (int) ($row['imports']['successful_rows'] ?? 0),
                $row['imports']['latest_at'] ?? '',
                $row['last_activity_at'] ?? '',
                (int) ($row['online_now'] ?? 0),
            ]);
        }

        rewind($out);
        $csv = (string) stream_get_contents($out);
        fclose($out);

        return $csv;
    }

    public function renderCollegeCsv(array $data): string
    {
        $detail = $data['detail'];
        $college = $detail['college'];
        $students = $detail['students'];

        $out = fopen('php://temp', 'r+');
        fwrite($out, "\xEF\xBB\xBF");
        fputcsv($out, ["AptRun Verified College Report — {$college['name']}"]);
        fputcsv($out, ['Verification ID', $data['meta']['ref'], 'Generated At (IST)', $data['meta']['generated_at_label'], 'Generated By', $data['meta']['actor_label']]);
        fputcsv($out, ['College Code', $college['code'] ?? '', 'Location', trim(($college['city'] ?? '').' '.($college['state'] ?? '')), 'Status', $detail['status_label'] ?? '', 'Window (Days)', $detail['days']]);
        fputcsv($out, []);
        fputcsv($out, ['Summary Metric', 'Value']);
        fputcsv($out, ['Students On File (Imported / Total)', $students['total'] ?? 0]);
        fputcsv($out, ['Students Password Set (Activated)', $students['activated'] ?? 0]);
        fputcsv($out, ['Students Ever Signed In', $students['ever_seen'] ?? 0]);
        fputcsv($out, ['Students Active (Last 7 Days)', $students['active_7d'] ?? 0]);
        fputcsv($out, ['CSV Import Batches', $data['summary']['import_batches']]);
        fputcsv($out, ['Total CSV Imported Students', $data['summary']['imported_students']]);
        fputcsv($out, []);

        fputcsv($out, ['TPO & Coordinator Accounts']);
        fputcsv($out, ['Name', 'Email', 'Role', 'Status', 'Password Set', 'Password Set At', 'First Sign-In', 'Last Seen', 'Sign-Ins', 'Visits', 'Push Mails Sent']);
        foreach ($detail['accounts'] as $a) {
            $pwdSet = ($a['has_set_password'] ?? ! empty($a['password_set_at'])) ? 'Yes' : 'No';
            fputcsv($out, [
                $a['user']['name'] ?? '',
                $a['user']['email'] ?? '',
                $a['user']['role'] ?? '',
                $a['state_label'] ?? $a['state'] ?? '',
                $pwdSet,
                $a['password_set_at'] ?? '',
                $a['first_signin_at'] ?? '',
                $a['last_seen_at'] ?? '',
                $a['sign_ins'] ?? 0,
                $a['visits'] ?? 0,
                $a['reminder_count'] ?? 0,
            ]);
        }
        fputcsv($out, []);

        fputcsv($out, ['CSV Student Import History']);
        fputcsv($out, ['Filename', 'Department', 'Year', 'Branch', 'Imported', 'Total Rows', 'Failed', 'Uploaded By', 'Status', 'Created At']);
        foreach ($detail['imports'] as $imp) {
            fputcsv($out, [
                $imp['original_filename'] ?? '',
                $imp['department_code'] ?? '',
                $imp['study_year'] ?? '',
                $imp['branch_code'] ?? '',
                $imp['successful_rows'] ?? 0,
                $imp['total_rows'] ?? 0,
                $imp['failed_rows'] ?? 0,
                $imp['uploaded_by_name'] ?? '',
                $imp['status'] ?? '',
                $imp['created_at'] ?? '',
            ]);
        }
        fputcsv($out, []);

        fputcsv($out, ['People & Student Activity Breakdown']);
        fputcsv($out, ['Name', 'Email', 'Role', 'Roll No', 'Branch', 'Status', 'Password Set', 'Sign-Ins', 'Visits', 'Active Seconds', 'Last Seen']);
        foreach ($data['people'] as $p) {
            $u = $p['user'];
            $pwdSet = ($p['has_set_password'] ?? ! empty($p['password_set_at'])) ? 'Yes' : 'No';
            fputcsv($out, [
                $u['name'] ?? '',
                $u['email'] ?? '',
                $u['role'] ?? '',
                $u['roll_number'] ?? '',
                $u['branch'] ?? $u['department'] ?? '',
                $p['state_label'] ?? $p['state'] ?? '',
                $pwdSet,
                $p['sign_ins'] ?? 0,
                $p['visits'] ?? 0,
                $p['active_seconds'] ?? 0,
                $p['last_seen_at'] ?? '',
            ]);
        }

        rewind($out);
        $csv = (string) stream_get_contents($out);
        fclose($out);

        return $csv;
    }

    /**
     * @param  array<string, mixed>  $fingerprintPayload
     * @return array{ref: string, hash: string, generated_at_label: string, actor_label: string}
     */
    private function verificationMeta(string $prefix, array $fingerprintPayload, User $actor, \Carbon\CarbonInterface $generatedAt): array
    {
        $hmac = hash_hmac('sha256', json_encode($fingerprintPayload) ?: $prefix, (string) config('app.key', 'aptrun'));
        $short = strtoupper(substr($hmac, 0, 10));
        $roleLabel = match ($actor->role) {
            User::ROLE_SUPERADMIN => 'Superadmin',
            User::ROLE_ADMIN_INTERNAL => 'AptRun Staff',
            default => Str::headline((string) $actor->role),
        };

        return [
            'ref' => "APT-{$prefix}-{$short}",
            'hash' => strtoupper(substr($hmac, 0, 20)),
            'generated_at_label' => $generatedAt->format('d M Y, h:i A').' IST',
            'actor_label' => "{$actor->name} ({$roleLabel})",
        ];
    }

    /** @param array{ref: string, hash: string, generated_at_label: string, actor_label: string} $meta */
    private function renderDompdf(string $html, string $orientation, array $meta): string
    {
        $options = new Options;
        $options->set('isRemoteEnabled', false);
        $options->set('isPhpEnabled', false);
        $options->set('isHtml5ParserEnabled', true);
        $options->set('defaultFont', 'DejaVu Sans');
        $options->set('tempDir', $this->workDirectory());
        $options->set('chroot', [base_path('resources'), public_path()]);

        $dompdf = new Dompdf($options);
        $dompdf->setPaper('A4', $orientation);
        $dompdf->loadHtml($html);
        $dompdf->render();

        $canvas = $dompdf->getCanvas();
        $font = $dompdf->getFontMetrics()->getFont('DejaVu Sans');
        $height = $canvas->get_height();
        $canvas->page_text(
            32,
            $height - 24,
            "AptRun Official Verified Report  |  Ref: {$meta['ref']}  |  Generated: {$meta['generated_at_label']}  |  Page {PAGE_NUM} of {PAGE_COUNT}",
            $font,
            7.5,
            [0.42, 0.45, 0.52]
        );

        return (string) $dompdf->output();
    }

    private function workDirectory(): string
    {
        $dir = storage_path('app/private/dompdf');
        if (! is_dir($dir)) {
            mkdir($dir, 0775, true);
        }

        return $dir;
    }
}
