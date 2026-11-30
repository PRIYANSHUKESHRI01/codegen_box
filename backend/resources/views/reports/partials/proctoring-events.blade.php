@use('App\Support\ReportFormat', 'F')
@php
    $strikes = (int) ($integrity['strikes'] ?? 0);
    $warnings = (int) ($integrity['warnings'] ?? 0);
    $locked = ! empty($integrity['locked']);
    $events = $integrity['events'] ?? [];
    $compact = ! empty($compact);
@endphp

@if (count($events) === 0 && $strikes === 0 && ! $locked)
    @if (! $compact)
        <div class="callout good">No proctoring warnings or strikes were recorded during this sitting.</div>
    @endif
@else
    <p style="margin-bottom:6px;">
        <span class="badge {{ $strikes > 0 ? 'bad' : 'good' }}">{{ $strikes }} {{ $strikes === 1 ? 'Strike' : 'Strikes' }}</span>
        <span class="badge {{ $warnings > 0 ? 'warn' : 'muted' }}" style="margin-left:3px;">{{ $warnings }} {{ $warnings === 1 ? 'Warning' : 'Warnings' }}</span>
        @if ($locked)
            <span class="badge bad" style="margin-left:3px;">Sitting Locked by Proctoring</span>
        @endif
    </p>
    @if ($events)
        <table class="grid">
            <tr>
                <th style="width:86px;">Time (Min &amp; Sec)</th>
                <th style="width:62px;">Type</th>
                <th style="width:130px;">Event</th>
                <th>Detailed Reason</th>
            </tr>
            @foreach ($events as $k => $e)
                <tr class="{{ $k % 2 ? 'alt' : '' }}">
                    <td class="nowrap">
                        <b>{{ $e['elapsed'] ?? '—' }}</b>
                        @if (! empty($e['at']))
                            <div class="small muted">{{ F::date($e['at'], true) }}</div>
                        @endif
                    </td>
                    <td>
                        @if (($e['kind'] ?? ($e['counted'] ? 'strike' : 'warning')) === 'strike')
                            <span class="badge bad">Strike</span>
                        @else
                            <span class="badge warn">Warning</span>
                        @endif
                    </td>
                    <td><b>{{ $e['label'] }}</b></td>
                    <td>{{ $e['detail'] ?? ($e['counted'] ? 'Recorded as an official strike.' : 'Recorded as a proctoring warning.') }}</td>
                </tr>
            @endforeach
        </table>
    @endif
@endif
