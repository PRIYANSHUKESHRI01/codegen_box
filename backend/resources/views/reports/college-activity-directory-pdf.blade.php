<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="utf-8">
<title>AptRun Verified College Activity Report</title>
<style>
  @page { margin: 22px 24px 36px 24px; }
  body { font-family: "DejaVu Sans", sans-serif; font-size: 9px; color: #0f172a; line-height: 1.4; }
  .banner { border: 1.5px solid #4338ca; border-radius: 8px; padding: 12px 16px; background: #eef2ff; margin-bottom: 12px; }
  .brand-row { width: 100%; border-collapse: collapse; }
  .brand-title { font-size: 15px; font-weight: 800; color: #1e1b4b; margin: 0; }
  .brand-sub { font-size: 9px; color: #475569; margin: 2px 0 0 0; }
  .verified-badge { display: inline-block; background: #047857; color: #ffffff; font-size: 8px; font-weight: 700; padding: 3px 8px; border-radius: 99px; letter-spacing: 0.4px; }
  .meta-text { font-size: 8px; color: #334155; text-align: right; }
  .kpi-table { width: 100%; border-collapse: separate; border-spacing: 6px 0; margin: 0 -6px 12px -6px; }
  .kpi-cell { border: 1px solid #cbd5e1; background: #f8fafc; border-radius: 6px; padding: 8px 10px; width: 20%; vertical-align: top; }
  .kpi-label { font-size: 7.5px; font-weight: 700; text-transform: uppercase; color: #64748b; }
  .kpi-val { font-size: 14px; font-weight: 800; color: #0f172a; margin-top: 2px; }
  .kpi-sub { font-size: 7.5px; color: #475569; margin-top: 2px; }
  table.grid { width: 100%; border-collapse: collapse; margin-top: 6px; }
  table.grid th { background: #1e293b; color: #ffffff; font-size: 7.5px; font-weight: 700; text-transform: uppercase; text-align: left; padding: 6px 6px; }
  table.grid td { border-bottom: 1px solid #e2e8f0; padding: 6px 6px; vertical-align: top; font-size: 8px; }
  table.grid tr:nth-child(even) td { background: #f8fafc; }
  .pill { display: inline-block; padding: 1.5px 6px; border-radius: 99px; font-size: 7px; font-weight: 700; }
  .pill-ok { background: #d1fae5; color: #065f46; }
  .pill-warn { background: #fef3c7; color: #92400e; }
  .pill-bad { background: #fee2e2; color: #991b1b; }
  .pill-muted { background: #e2e8f0; color: #334155; }
  .muted { color: #64748b; font-size: 7.5px; }
  .mono { font-family: "DejaVu Sans Mono", monospace; }
</style>
</head>
<body>
  <div class="banner">
    <table class="brand-row">
      <tr>
        <td style="width:65%; vertical-align:top;">
          <span class="verified-badge">VERIFIED APTRUN REPORT</span>
          <h1 class="brand-title" style="margin-top:5px;">College Activity, Adoption &amp; Student Tracking Report</h1>
          <p class="brand-sub">
            Filter: Status <strong>{{ strtoupper($filters['status']) }}</strong>
            @if($filters['q'] !== '') &middot; Search: &ldquo;{{ $filters['q'] }}&rdquo; @endif
            &middot; Sort: <strong>{{ $filters['sort'] }}</strong>
          </p>
        </td>
        <td class="meta-text" style="width:35%; vertical-align:top;">
          <div><strong>Ref ID:</strong> <span class="mono">{{ $meta['ref'] }}</span></div>
          <div><strong>Generated:</strong> {{ $meta['generated_at_label'] }}</div>
          <div><strong>Issued By:</strong> {{ $meta['actor_label'] }}</div>
          <div><strong>Verification Hash:</strong> <span class="mono">{{ $meta['hash'] }}</span></div>
        </td>
      </tr>
    </table>
  </div>

  <table class="kpi-table">
    <tr>
      <td class="kpi-cell">
        <div class="kpi-label">Total Colleges</div>
        <div class="kpi-val">{{ number_format($totals['campuses']) }}</div>
        <div class="kpi-sub">{{ $totals['active_campuses'] }} active &middot; {{ $totals['needs_followup_campuses'] }} follow-up</div>
      </td>
      <td class="kpi-cell">
        <div class="kpi-label">TPO Password Set</div>
        <div class="kpi-val">{{ number_format($totals['tpo_password_set_campuses']) }} / {{ number_format($totals['campuses']) }}</div>
        <div class="kpi-sub">{{ number_format($totals['tpo_logged_in_campuses']) }} colleges logged in</div>
      </td>
      <td class="kpi-cell">
        <div class="kpi-label">Total Students Imported / On File</div>
        <div class="kpi-val">{{ number_format($totals['total_students']) }}</div>
        <div class="kpi-sub">{{ number_format($totals['total_batches']) }} CSV batches ({{ number_format($totals['total_imported']) }} rows)</div>
      </td>
      <td class="kpi-cell">
        <div class="kpi-label">Students Password Set</div>
        <div class="kpi-val">{{ number_format($totals['activated_students']) }} ({{ $totals['activation_pct'] }}%)</div>
        <div class="kpi-sub">{{ number_format($totals['ever_seen_students']) }} ever signed in</div>
      </td>
      <td class="kpi-cell">
        <div class="kpi-label">Students Active (7 Days)</div>
        <div class="kpi-val">{{ number_format($totals['active_7d_students']) }}</div>
        <div class="kpi-sub">Verified engagement window</div>
      </td>
    </tr>
  </table>

  <table class="grid">
    <thead>
      <tr>
        <th style="width:19%;">College &amp; City</th>
        <th style="width:13%;">TPO Adoption Status</th>
        <th style="width:22%;">TPO Credentials &amp; Password Set</th>
        <th style="width:13%;">Plan</th>
        <th style="width:17%;">Students (Set Pwd / Total / 7d Active)</th>
        <th style="width:16%;">CSV Student Imports &amp; Last Seen</th>
      </tr>
    </thead>
    <tbody>
      @forelse($rows as $row)
        @php
          $status = $row['status'] ?? 'no_tpo';
          $pillClass = match($status) {
            'active' => 'pill-ok',
            'password_set', 'tried' => 'pill-warn',
            'not_opened', 'dormant' => 'pill-bad',
            default => 'pill-muted',
          };
          $stuTotal = (int) ($row['students']['total'] ?? 0);
          $stuAct = (int) ($row['students']['activated'] ?? 0);
          $stuSeen = (int) ($row['students']['ever_seen'] ?? 0);
          $stu7d = (int) ($row['students']['active_7d'] ?? 0);
          $stuPct = $stuTotal > 0 ? round(($stuAct / $stuTotal) * 100) : 0;
        @endphp
        <tr>
          <td>
            <strong>{{ $row['name'] }}</strong>
            <div class="muted">{{ collect([$row['city'] ?? null, $row['code'] ?? null])->filter()->implode(' · ') ?: '—' }}</div>
          </td>
          <td>
            <span class="pill {{ $pillClass }}">{{ $row['status_label'] }}</span>
            @if(($row['online_now'] ?? 0) > 0)
              <div class="muted" style="color:#065f46; font-weight:700; margin-top:2px;">{{ $row['online_now'] }} online now</div>
            @endif
          </td>
          <td>
            @forelse($row['tpos'] ?? [] as $t)
              <div style="margin-bottom:3px;">
                <span class="mono">{{ $t['email'] }}</span>
                <div class="muted">
                  Pwd: <strong>{{ !empty($t['has_set_password']) ? 'SET' : 'NOT SET' }}</strong>
                  @if(!empty($t['password_set_at'])) ({{ \Carbon\Carbon::parse($t['password_set_at'])->timezone('Asia/Kolkata')->format('d M Y') }}) @endif
                  &middot; {{ $t['sign_ins'] ?? 0 }} logins
                </div>
              </div>
            @empty
              <span class="muted">No TPO account</span>
            @endforelse
          </td>
          <td>
            @if(!empty($row['plan']))
              <strong>{{ $row['plan']['name'] }}</strong>
              @if(!empty($row['plan']['is_demo']))
                <div class="muted">Demo ({{ $row['plan']['days_left'] !== null ? ($row['plan']['days_left'] >= 0 ? $row['plan']['days_left'].'d left' : 'ended') : 'active' }})</div>
              @endif
            @else
              <span class="muted">No active plan</span>
            @endif
          </td>
          <td>
            <strong>{{ $stuAct }} / {{ $stuTotal }}</strong> set pwd ({{ $stuPct }}%)
            <div class="muted">{{ $stuSeen }} ever signed in &middot; <strong>{{ $stu7d }} active 7d</strong></div>
          </td>
          <td>
            @if(($row['imports']['batches'] ?? 0) > 0)
              <strong>{{ $row['imports']['batches'] }}</strong> batch(es) &middot; {{ $row['imports']['successful_rows'] }} imported
              @if(!empty($row['imports']['latest_at']))
                <div class="muted">Last CSV: {{ \Carbon\Carbon::parse($row['imports']['latest_at'])->timezone('Asia/Kolkata')->format('d M Y') }}</div>
              @endif
            @else
              <span class="muted">No CSV imports</span>
            @endif
            <div class="muted">
              Last seen: {{ !empty($row['last_activity_at']) ? \Carbon\Carbon::parse($row['last_activity_at'])->timezone('Asia/Kolkata')->format('d M Y, h:i A') : 'Never' }}
            </div>
          </td>
        </tr>
      @empty
        <tr><td colspan="6" style="text-align:center; padding:16px;" class="muted">No colleges matched the selected filter.</td></tr>
      @endforelse
    </tbody>
  </table>
</body>
</html>
