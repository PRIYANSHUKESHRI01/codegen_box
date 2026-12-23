/**
 * Shared date/time + relative-ago formatting helpers for SuperAdmin push-mail
 * and reminder history badges so operators immediately see both exact timestamp
 * and elapsed duration ("how long ago") before re-triggering emails.
 */

export function formatRelativeAgo(
  iso: string | null | undefined,
  nowMs: number = Date.now(),
): string | null {
  if (!iso) return null;
  const ts = new Date(iso).getTime();
  if (Number.isNaN(ts)) return null;

  const diffSec = Math.max(0, Math.floor((nowMs - ts) / 1000));
  if (diffSec < 60) return 'just now';

  const diffMin = Math.floor(diffSec / 60);
  if (diffMin < 60) return `${diffMin}m ago`;

  const diffHr = Math.floor(diffMin / 60);
  if (diffHr < 24) return `${diffHr}h ago`;

  const diffDays = Math.floor(diffHr / 24);
  if (diffDays < 30) return `${diffDays}d ago`;

  const diffMonths = Math.floor(diffDays / 30);
  if (diffMonths < 12) return `${diffMonths}mo ago`;

  const diffYears = Math.floor(diffDays / 365);
  return `${diffYears}y ago`;
}

export function formatPushTimestamp(
  iso: string | null | undefined,
  nowMs: number = Date.now(),
): { exact: string; relative: string; combined: string } | null {
  if (!iso) return null;
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return null;

  const exact = date.toLocaleString('en-IN', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
  const relative = formatRelativeAgo(iso, nowMs) ?? '';

  return {
    exact,
    relative,
    combined: relative ? `${exact} · ${relative}` : exact,
  };
}
