<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="utf-8">
<title>AptRun Verified Report — {{ $detail['college']['name'] }}</title>
<style>
  @page { margin: 22px 26px 36px 26px; }
  body { font-family: "DejaVu Sans", sans-serif; font-size: 9px; color: #0f172a; line-height: 1.4; }
  .banner { border: 1.5px solid #4338ca; border-radius: 8px; padding: 12px 16px; background: #eef2ff; margin-bottom: 12px; }
  .brand-row { width: 100%; border-collapse: collapse; }
  .verified-badge { display: inline-block; background: #047857; color: #ffffff; font-size: 8px; font-weight: 700; padding: 3px 8px; border-radius: 99px; }
  .h1 { font-size: 16px; font-weight: 800; color: #1e1b4b; margin: 5px 0 2px 0; }
  .sub { font-size: 9px; color: #475569; margin: 0; }
  .meta-text { font-size: 8px; color: #334155; text-align: right; }
  .mono { font-family: "DejaVu Sans Mono", monospace; }
  .kpi-table { width: 100%; border-collapse: separate; border-spacing: 6px 0; margin: 0 -6px 14px -6px; }
  .kpi-cell { border: 1px solid #cbd5e1; background: #f8fafc; border-radius: 6px; padding: 8px 10px; width: 25%; vertical-align: top; }
  .kpi-label { font-size: 7.5px; font-weight: 700; text-transform: uppercase; color: #64748b; }
  .kpi-val { font-size: 14px; font-weight: 800; color: #0f172a; margin-top: 2px; }
  .kpi-sub { font-size: 7.5px; color: #475569; margin-top: 2px; }
  .sec-title { font-size: 10.5px; font-weight: 800; color: #1e293b; border-bottom: 1.5px solid #cbd5e1; padding-bottom: 3px; margin: 12px 0 6px 0; }
  table.grid { width: 100%; border-collapse: collapse; margin-bottom: 10px; }
  table.grid th { background: #1e293b; color: #ffffff; font-size: 7.5px; font-weight: 700; text-transform: uppercase; text-align: left; padding: 5px 6px; }
  table.grid td { border-bottom: 1px solid #e2e8f0; padding: 5px 6px; font-size: 8px; vertical-align: top; }
  table.grid tr:nth-child(even) td { background: #f8fafc; }
  .pill { display: inline-block; padding: 1.5px 6px; border-radius: 99px; font-size: 7px; font-weight: 700; }
  .pill-ok { background: #d1fae5; color: #065f46; }
  .pill-warn { background: #fef3c7; color: #92400e; }
  .pill-bad { background: #fee2e2; color: #991b1b; }
  .muted { color: #64748b; font-size: 7.5px; }
</style>
</head>
<body>
  @php
    $college = $detail['college'];
    $stu = $detail['students'];
  @endphp

  <div class="banner">
    <table class="brand-row">
      <tr>
        <td style="width:62%; vertical-align:top;">
          <span class="verified-badge">VERIFIED APTRUN COLLEGE REPORT</span>
          <h1 class="h1">{{ $college['name'] }}</h1>
          <p class="sub">
            {{ collect([$college['city'] ?? null, $college['state'] ?? null, $college['code'] ?? null])->filter()->implode(' · ') }}
            @if(!empty($college['plan']))
              &middot; Plan: <strong>{{ $college['plan']['name'] }}</strong>
            @endif
            &middot; Status: <strong>{{ $detail['status_label'] }}</strong>
          </p>
        </td>
        <td class="meta-text" style="width:38%; vertical-align:top;">
          <div><strong>Ref ID:</strong> <span class="mono">{{ $meta['ref'] }}</span></div>
          <div><strong>Window:</strong> Last {{ $detail['days'] }} Days</div>
          <div><strong>Generated:</strong> {{ $meta['generated_at_label'] }}</div>
          <div><strong>Issued By:</strong> {{ $meta['actor_label'] }}</div>
          <div><strong>Hash:</strong> <span class="mono">{{ $meta['hash'] }}</span></div>
        </td>
      </tr>
    </table>
  </div>

  <table class="kpi-table">
    <tr>
      <td class="kpi-cell">
        <div class="kpi-label">TPO Password Set</div>
        <div class="kpi-val">{{ $summary['tpo_password_set'] }} / {{ $summary['tpo_total'] }}</div>
        <div class="kpi-sub">{{ $summary['tpo_logged_in'] }} TPO(s) signed in</div>
      </td>
      <td class="kpi-cell">
        <div class="kpi-label">Students Imported / Total</div>
        <div class="kpi-val">{{ number_format($stu['total'] ?? 0) }}</div>
        <div class="kpi-sub">{{ $summary['import_batches'] }} CSV batch(es) ({{ number_format($summary['imported_students']) }} imported)</div>
      </td>
      <td class="kpi-cell">
        <div class="kpi-label">Students Password Set</div>
        <div class="kpi-val">{{ number_format($stu['activated'] ?? 0) }} ({{ $summary['activation_pct'] }}%)</div>
        <div class="kpi-sub">{{ number_format($stu['ever_seen'] ?? 0) }} ever signed in</div>
      </td>
      <td class="kpi-cell">
        <div class="kpi-label">Active (Last 7 Days)</div>
        <div class="kpi-val">{{ number_format($stu['active_7d'] ?? 0) }} ({{ $summary['active_7d_pct'] }}%)</div>
        <div class="kpi-sub">{{ $detail['online_now'] ?? 0 }} online right now</div>
      </td>
    </tr>
  </table>

  <div class="sec-title">1. TPO &amp; Coordinator Credential Status</div>
  <table class="grid">
    <thead>
      <tr>
        <th>Name &amp; Email</th>
        <th>Role</th>
        <th>Status</th>
        <th>Password Set</th>
        <th>First Sign-In</th>
        <th>Last Seen</th>
        <th>Sign-Ins / Visits</th>
      </tr>
    </thead>
    <tbody>
      @forelse($detail['accounts'] as $a)
        @php $pwdSet = !empty($a['has_set_password']) || !empty($a['password_set_at']); @endphp
        <tr>
          <td><strong>{{ $a['user']['name'] }}</strong><div class="muted mono">{{ $a['user']['email'] }}</div></td>
          <td>{{ $a['user']['role'] === 'admin_tpo' ? 'College TPO' : 'Coordinator' }}</td>
          <td><span class="pill {{ ($a['state'] ?? '') === 'active' ? 'pill-ok' : 'pill-warn' }}">{{ $a['state_label'] ?? $a['state'] }}</span></td>
          <td>
            <strong>{{ $pwdSet ? 'YES' : 'NO' }}</strong>
            @if(!empty($a['password_set_at'])) <div class="muted">{{ \Carbon\Carbon::parse($a['password_set_at'])->timezone('Asia/Kolkata')->format('d M Y') }}</div> @endif
          </td>
          <td>{{ !empty($a['first_signin_at']) ? \Carbon\Carbon::parse($a['first_signin_at'])->timezone('Asia/Kolkata')->format('d M Y, h:i A') : 'Not yet' }}</td>
          <td>{{ !empty($a['last_seen_at']) ? \Carbon\Carbon::parse($a['last_seen_at'])->timezone('Asia/Kolkata')->format('d M Y, h:i A') : 'Never' }}</td>
          <td>{{ $a['sign_ins'] ?? 0 }} sign-ins / {{ $a['visits'] ?? 0 }} visits</td>
        </tr>
      @empty
        <tr><td colspan="7" class="muted">No TPO or coordinator account assigned.</td></tr>
      @endforelse
    </tbody>
  </table>

  <div class="sec-title">2. CSV Student Import Batches ({{ count($detail['imports'] ?? []) }})</div>
  <table class="grid">
    <thead>
      <tr>
        <th>File</th>
        <th>Cohort</th>
        <th>Imported / Total</th>
        <th>Uploaded By</th>
        <th>Status</th>
        <th>Uploaded At</th>
      </tr>
    </thead>
    <tbody>
      @forelse($detail['imports'] ?? [] as $imp)
        <tr>
          <td class="mono">{{ $imp['original_filename'] ?? '—' }}</td>
          <td>{{ collect([$imp['department_code'] ?? null, !empty($imp['study_year']) ? 'Yr '.$imp['study_year'] : null, $imp['branch_code'] ?? null])->filter()->implode(' · ') ?: 'General' }}</td>
          <td><strong>{{ $imp['successful_rows'] ?? 0 }}</strong> / {{ $imp['total_rows'] ?? 0 }} @if(($imp['failed_rows'] ?? 0) > 0) <span class="muted">({{ $imp['failed_rows'] }} failed)</span> @endif</td>
          <td>{{ $imp['uploaded_by_name'] ?? '—' }}</td>
          <td>{{ ucfirst(str_replace('_', ' ', $imp['status'] ?? '')) }}</td>
          <td>{{ !empty($imp['created_at']) ? \Carbon\Carbon::parse($imp['created_at'])->timezone('Asia/Kolkata')->format('d M Y, h:i A') : '—' }}</td>
        </tr>
      @empty
        <tr><td colspan="6" class="muted">No CSV import batches recorded.</td></tr>
      @endforelse
    </tbody>
  </table>

  <div class="sec-title">3. Most Used Platform Screens (Last {{ $detail['days'] }} Days)</div>
  <table class="grid">
    <thead>
      <tr>
        <th>Section</th>
        <th>Times Opened</th>
        <th>Unique Users</th>
        <th>Avg Time</th>
        <th>Avg Scroll</th>
      </tr>
    </thead>
    <tbody>
      @forelse(array_slice($detail['sections'] ?? [], 0, 15) as $sec)
        <tr>
          <td><strong>{{ $sec['section'] }}</strong></td>
          <td>{{ $sec['views'] }}</td>
          <td>{{ $sec['users'] }}</td>
          <td>{{ (int) round(($sec['avg_seconds'] ?? 0) / 60) }}m {{ ($sec['avg_seconds'] ?? 0) % 60 }}s</td>
          <td>{{ $sec['avg_scroll'] ?? 0 }}%</td>
        </tr>
      @empty
        <tr><td colspan="5" class="muted">No screen usage recorded in this window.</td></tr>
      @endforelse
    </tbody>
  </table>

  <div class="sec-title">4. People &amp; Student Activity Snapshot (Showing {{ min(count($people), 100) }} of {{ $people_total }})</div>
  <table class="grid">
    <thead>
      <tr>
        <th>Name &amp; Email</th>
        <th>Cohort</th>
        <th>Status</th>
        <th>Password Set</th>
        <th>Sign-Ins</th>
        <th>Last Seen</th>
      </tr>
    </thead>
    <tbody>
      @forelse(array_slice($people, 0, 100) as $p)
        @php
          $u = $p['user'];
          $pwdSet = !empty($p['has_set_password']) || !empty($p['password_set_at']);
        @endphp
        <tr>
          <td><strong>{{ $u['name'] }}</strong> <span class="muted">({{ $u['role'] }})</span><div class="muted mono">{{ $u['email'] }}</div></td>
          <td>{{ collect([$u['roll_number'] ?? null, $u['branch'] ?? $u['department'] ?? null, !empty($u['study_year']) ? 'Yr '.$u['study_year'] : null])->filter()->implode(' · ') ?: '—' }}</td>
          <td>{{ $p['state_label'] ?? $p['state'] }}</td>
          <td>{{ $pwdSet ? 'Yes' : 'No' }}</td>
          <td>{{ $p['sign_ins'] ?? 0 }}</td>
          <td>{{ !empty($p['last_seen_at']) ? \Carbon\Carbon::parse($p['last_seen_at'])->timezone('Asia/Kolkata')->format('d M Y') : 'Never' }}</td>
        </tr>
      @empty
        <tr><td colspan="6" class="muted">No users found for this college.</td></tr>
      @endforelse
    </tbody>
  </table>
</body>
</html>
