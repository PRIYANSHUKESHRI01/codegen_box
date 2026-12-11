export const IST_TIMEZONE = "Asia/Kolkata";

const IST_WHEN_FORMATTER = new Intl.DateTimeFormat("en-IN", {
  timeZone: IST_TIMEZONE,
  weekday: "short",
  day: "numeric",
  month: "short",
  hour: "numeric",
  minute: "2-digit",
  hour12: true,
});

const IST_MONTH_FORMATTER = new Intl.DateTimeFormat("en-IN", {
  timeZone: IST_TIMEZONE,
  month: "short",
});

const IST_DAY_FORMATTER = new Intl.DateTimeFormat("en-IN", {
  timeZone: IST_TIMEZONE,
  day: "numeric",
});

const IST_INPUT_PARTS = new Intl.DateTimeFormat("en-CA", {
  timeZone: IST_TIMEZONE,
  year: "numeric",
  month: "2-digit",
  day: "2-digit",
  hour: "2-digit",
  minute: "2-digit",
  hour12: false,
});

/**
 * Converts a <input type="datetime-local"> value (a timezone-less wall-clock
 * string the browser reports in the viewer's own local time) into a real UTC
 * instant safe to send to the API. Without this conversion, the raw string
 * gets posted as-is and a UTC-timezoned Laravel app stores the local
 * wall-clock numbers as if they were already UTC — silently shifting every
 * contest/drive time by the creator's UTC offset (e.g. 5:30 hours for IST),
 * which is exactly the "contest set for 11:13 shows up at 4:41 am" bug.
 */
export function localDatetimeInputToUtcIso(localValue: string): string {
  return new Date(localValue).toISOString();
}

/**
 * Converts a <input type="datetime-local"> wall-clock string entered as
 * Indian Standard Time (Asia/Kolkata, UTC+05:30) into an exact UTC ISO string,
 * regardless of the admin's OS/browser timezone.
 */
export function istDatetimeInputToUtcIso(val: string | null | undefined): string | null {
  if (!val || !val.trim()) return null;
  const trimmed = val.trim();
  const match = /^(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2})(?::(\d{2}))?$/.exec(trimmed);
  if (match) {
    const [, y, m, d, hh, mm, ss] = match;
    const dt = new Date(`${y}-${m}-${d}T${hh}:${mm}:${ss || "00"}+05:30`);
    return Number.isNaN(dt.getTime()) ? trimmed : dt.toISOString();
  }
  const dt = new Date(trimmed);
  return Number.isNaN(dt.getTime()) ? trimmed : dt.toISOString();
}

/**
 * Formats an ISO/Date/epoch instant into `YYYY-MM-DDTHH:mm` in Asia/Kolkata (+05:30)
 * suitable for `<input type="datetime-local">` values.
 */
export function toIstDatetimeInput(value: Date | string | number): string {
  const target = value instanceof Date ? value : new Date(value);
  if (Number.isNaN(target.getTime())) return "";
  const parts = Object.fromEntries(IST_INPUT_PARTS.formatToParts(target).map((p) => [p.type, p.value]));
  const hour = parts.hour === "24" ? "00" : parts.hour;
  return `${parts.year}-${parts.month}-${parts.day}T${hour}:${parts.minute}`;
}

/**
 * Returns `YYYY-MM-DDTHH:mm` in Asia/Kolkata (+05:30) shifted by `days` from now,
 * suitable for prefilling `<input type="datetime-local">` in IST.
 */
export function addDaysIstDatetime(days: number): string {
  return toIstDatetimeInput(Date.now() + days * 86400_000);
}

/**
 * Returns `YYYY-MM-DDTHH:mm` in Asia/Kolkata (+05:30) shifted by `minutes` from now.
 */
export function addMinutesIstDatetime(minutes: number): string {
  return toIstDatetimeInput(Date.now() + minutes * 60_000);
}

/** Formats an ISO/Date instant in exact Indian Standard Time (e.g. "Tue, 8 Dec, 3:22 pm IST"). */
export function formatIstDateTime(value: string | Date, withSuffix = false): string {
  const d = value instanceof Date ? value : new Date(value);
  if (Number.isNaN(d.getTime())) return "";
  const formatted = IST_WHEN_FORMATTER.format(d);
  return withSuffix ? `${formatted} IST` : formatted;
}

/** Extracts short month and numeric day in exact Indian Standard Time for calendar badges. */
export function istDateTileParts(value: string | Date): { month: string; day: string } {
  const d = value instanceof Date ? value : new Date(value);
  if (Number.isNaN(d.getTime())) return { month: "", day: "" };
  return {
    month: IST_MONTH_FORMATTER.format(d),
    day: IST_DAY_FORMATTER.format(d),
  };
}

/**
 * The inverse of localDatetimeInputToUtcIso — formats a UTC ISO timestamp
 * from the API into the local wall-clock string a datetime-local input
 * expects for its value/prefill, so editing an existing contest/drive shows
 * the time its creator actually meant instead of a raw UTC slice.
 */
export function utcIsoToLocalDatetimeInput(utcIso: string | null | undefined): string {
  if (!utcIso) return "";
  const d = new Date(utcIso);
  if (Number.isNaN(d.getTime())) return "";
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
}
