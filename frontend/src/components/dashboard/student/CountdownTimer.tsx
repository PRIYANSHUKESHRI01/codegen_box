"use client";

import { useEffect, useRef, useState } from "react";
import { cn } from "@/lib/utils";

interface CountdownTimerProps {
  /** Minutes from first render until the event starts (ignored when `targetIso` is provided). */
  minutesFromNow?: number;
  /** Exact ISO timestamp to count down to, giving second-level accuracy. */
  targetIso?: string | null;
  /** Server-client clock delta (`serverNowMs - clientNowMs`) so countdowns match server time. */
  clockOffsetMs?: number;
  /** Invoked once when an active countdown reaches zero. */
  onComplete?: () => void;
  className?: string;
  compact?: boolean;
  /**
   * "raised" gives each unit a solid white (surface) tile with a real
   * shadow, for sitting on top of a tinted panel — the default `elevated`
   * fill is itself a faint tint and goes muddy against one.
   */
  variant?: "default" | "raised";
}

function pad(n: number) {
  return n.toString().padStart(2, "0");
}

function resolveTargetMs(
  minutesFromNow: number | undefined,
  targetIso: string | null | undefined,
  nowMs: number
): number {
  if (targetIso) {
    const parsed = Date.parse(targetIso);
    if (!Number.isNaN(parsed)) return parsed;
  }
  return nowMs + (minutesFromNow ?? 0) * 60 * 1000;
}

export function CountdownTimer({
  minutesFromNow,
  targetIso,
  clockOffsetMs = 0,
  onComplete,
  className,
  compact = false,
  variant = "default",
}: CountdownTimerProps) {
  // Resolve the target once on mount so the ticking is stable across renders
  // (and never runs during SSR, avoiding hydration mismatch).
  const [target, setTarget] = useState<number | null>(null);
  const [remaining, setRemaining] = useState(() => Math.max(0, Math.ceil((minutesFromNow ?? 0) * 60)));
  const onCompleteRef = useRef(onComplete);
  onCompleteRef.current = onComplete;
  const firedRef = useRef(false);

  useEffect(() => {
    firedRef.current = false;
    const nowMs = Date.now() + clockOffsetMs;
    const t = resolveTargetMs(minutesFromNow, targetIso, nowMs);
    setTarget(t);
    setRemaining(Math.max(0, Math.ceil((t - nowMs) / 1000)));
  }, [minutesFromNow, targetIso, clockOffsetMs]);

  useEffect(() => {
    if (target === null) return;
    const nowMs = Date.now() + clockOffsetMs;
    const diffMs = target - nowMs;
    if (diffMs <= 0) {
      setRemaining(0);
      return;
    }

    const complete = () => {
      setRemaining(0);
      if (!firedRef.current) {
        firedRef.current = true;
        onCompleteRef.current?.();
      }
    };

    const id = window.setInterval(() => {
      const leftMs = target - (Date.now() + clockOffsetMs);
      if (leftMs <= 0) {
        window.clearInterval(id);
        complete();
      } else {
        setRemaining(Math.ceil(leftMs / 1000));
      }
    }, 1000);

    // Fire slightly after `target` passes so an immediate API reload observes the new server state.
    const completionTimer =
      diffMs <= 86_400_000
        ? window.setTimeout(() => {
            window.clearInterval(id);
            complete();
          }, diffMs + 200)
        : null;

    return () => {
      window.clearInterval(id);
      if (completionTimer !== null) window.clearTimeout(completionTimer);
    };
  }, [target, clockOffsetMs]);

  const days = Math.floor(remaining / 86400);
  const hours = Math.floor((remaining % 86400) / 3600);
  const minutes = Math.floor((remaining % 3600) / 60);
  const seconds = remaining % 60;

  if (compact) {
    return (
      <span className={cn("font-mono tabular-nums", className)}>
        {days > 0 ? `${days}d ` : ""}
        {pad(hours)}:{pad(minutes)}:{pad(seconds)}
      </span>
    );
  }

  const blocks = [
    ...(days > 0 ? [{ value: days, unit: "days" }] : []),
    { value: hours, unit: "hrs" },
    { value: minutes, unit: "min" },
    { value: seconds, unit: "sec" },
  ];

  return (
    <div className={cn("flex items-center gap-2", className)}>
      {blocks.map((b) => (
        <div
          key={b.unit}
          className={cn(
            "min-w-[52px] rounded-[10px] px-2.5 py-2 text-center",
            variant === "raised"
              ? "border border-white/70 bg-surface shadow-subtle dark:border-white/10"
              : "border border-border-subtle bg-elevated"
          )}
        >
          {/* tabular-nums matters more here than anywhere else on the page:
              without it the tile visibly jitters every single second as the
              glyph widths change. */}
          <div className="font-mono text-lg font-black leading-none tabular-nums text-primary">
            {pad(b.value)}
          </div>
          <div className="mt-1 text-3xs font-bold uppercase tracking-[0.1em] text-text-muted">{b.unit}</div>
        </div>
      ))}
    </div>
  );
}
