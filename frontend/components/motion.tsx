"use client";

import { useEffect, useRef, useState, type ReactNode } from "react";

const reducedMotion = () =>
  typeof window !== "undefined" && window.matchMedia("(prefers-reduced-motion: reduce)").matches;

/** Counts a real backend figure up from zero once it arrives. */
export function CountUp({
  value,
  decimals = 0,
  duration = 750,
  className = "",
}: {
  value: number;
  decimals?: number;
  duration?: number;
  className?: string;
}) {
  const [display, setDisplay] = useState(value);
  const frame = useRef(0);

  useEffect(() => {
    if (reducedMotion()) {
      setDisplay(value);
      return;
    }
    const start = performance.now();
    const tick = (now: number) => {
      const progress = Math.min(1, (now - start) / duration);
      const eased = 1 - Math.pow(1 - progress, 3);
      setDisplay(value * eased);
      if (progress < 1) frame.current = requestAnimationFrame(tick);
    };
    frame.current = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frame.current);
  }, [value, duration]);

  return (
    <span className={className}>
      {display.toLocaleString(undefined, {
        minimumFractionDigits: decimals,
        maximumFractionDigits: decimals,
      })}
    </span>
  );
}

export interface MeterSegment {
  value: number;
  className: string;
  label: string;
}

/** A composition bar for real counts; widths are shares of the total. */
export function Meter({ segments, label }: { segments: MeterSegment[]; label: string }) {
  const total = segments.reduce((sum, segment) => sum + segment.value, 0);
  if (total <= 0) return null;
  return (
    <div className="meter" role="img" aria-label={label}>
      {segments.filter((segment) => segment.value > 0).map((segment) => (
        <span
          key={segment.label}
          className={segment.className}
          style={{ flexGrow: segment.value }}
          title={`${segment.label}: ${segment.value}`}
        />
      ))}
    </div>
  );
}

export function RadialGauge({
  value,
  max = 100,
  label,
  caption,
  tone = "var(--accent)",
}: {
  value: number | null;
  max?: number;
  label: string;
  caption?: ReactNode;
  tone?: string;
}) {
  const share = value === null ? 0 : Math.max(0, Math.min(100, (value / max) * 100));
  return (
    <div className="flex flex-col items-center gap-2">
      <div
        className="radial-gauge"
        style={{ ["--value" as string]: share, ["--gauge-color" as string]: tone }}
        role="img"
        aria-label={`${label}: ${value === null ? "not available" : `${Math.round(value)} out of ${max}`}`}
      >
        <div className="text-center">
          <p className="text-2xl font-semibold tabular-nums text-[var(--ink)]">
            {value === null ? "—" : <CountUp value={value} decimals={value % 1 === 0 ? 0 : 1} />}
          </p>
          <p className="text-[0.62rem] font-semibold uppercase tracking-[0.14em] text-[var(--ink-muted)]">of {max}</p>
        </div>
      </div>
      {caption ? <p className="text-center text-[0.7rem] text-[var(--ink-muted)]">{caption}</p> : null}
    </div>
  );
}

/** Vertical bars for a small real-value distribution (workflow stages, units). */
export function BarStrip({
  items,
  label,
}: {
  items: { label: string; value: number; className: string }[];
  label: string;
}) {
  const peak = Math.max(1, ...items.map((item) => item.value));
  return (
    <div className="flex h-full items-end gap-1.5" role="img" aria-label={`${label}: ${items.map((i) => `${i.label} ${i.value}`).join(", ")}`}>
      {items.map((item) => (
        <span key={item.label} className="flex h-full flex-1 items-end">
          <span
            className={`block w-full rounded-t-[3px] ${item.className}`}
            style={{ height: `${Math.max(4, (item.value / peak) * 100)}%`, minHeight: 4 }}
          />
        </span>
      ))}
    </div>
  );
}
