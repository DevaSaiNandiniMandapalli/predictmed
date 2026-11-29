"use client";

import { useId, useMemo, useState } from "react";
import type { LabPoint } from "@/lib/types";
import { formatDate, formatNumber } from "@/lib/format";

export interface Series {
  key: string;
  label: string;
  unit: string;
  points: LabPoint[];
  color: string;
}

const W = 720;
const H = 260;
const PAD = { top: 18, right: 18, bottom: 34, left: 48 };

export function LineChart({ series, ariaLabel, height = 260 }: { series: Series[]; ariaLabel: string; height?: number }) {
  const gradientId = useId().replace(/[:]/g, "");
  const [active, setActive] = useState<{ seriesKey: string; index: number } | null>(null);
  const primary = series.find((s) => s.points.length > 0);

  const geometry = useMemo(() => {
    const all = series.flatMap((s) => s.points);
    if (all.length === 0) return null;
    const dates = all.map((p) => new Date(p.date).getTime());
    const values = all.map((p) => p.value);
    const minX = Math.min(...dates);
    const maxX = Math.max(...dates);
    let minY = Math.min(...values);
    let maxY = Math.max(...values);
    const spanY = maxY - minY || Math.abs(maxY) || 1;
    minY = minY - spanY * 0.12;
    maxY = maxY + spanY * 0.12;
    const x = (time: number) => PAD.left + ((time - minX) / (maxX - minX || 1)) * (W - PAD.left - PAD.right);
    const y = (value: number) => H - PAD.bottom - ((value - minY) / (maxY - minY || 1)) * (H - PAD.top - PAD.bottom);
    const ticks = Array.from({ length: 4 }, (_, i) => minY + ((maxY - minY) / 4) * i);
    const xTicks = primary && primary.points.length > 1
      ? [0, Math.floor((primary.points.length - 1) / 2), primary.points.length - 1]
      : primary?.points.length === 1
        ? [0]
        : [];
    return { minX, maxX, x, y, ticks, xTicks, minY, maxY };
  }, [series, primary]);

  if (!geometry) {
    return <p className="py-10 text-center text-sm text-[var(--ink-muted)]">No plotted observations.</p>;
  }

  const activeSeries = series.find((s) => s.key === active?.seriesKey);
  const activePoint = active && activeSeries ? activeSeries.points[active.index] : null;

  const handleMove = (event: React.MouseEvent<SVGSVGElement>) => {
    const target = series.find((s) => s.key === (active?.seriesKey ?? primary?.key));
    const source = target ?? primary;
    if (!source || source.points.length === 0) return;
    const rect = event.currentTarget.getBoundingClientRect();
    const relative = ((event.clientX - rect.left) / rect.width) * W;
    let best = 0;
    let bestDistance = Infinity;
    source.points.forEach((point, index) => {
      const px = geometry.x(new Date(point.date).getTime());
      const distance = Math.abs(px - relative);
      if (distance < bestDistance) {
        bestDistance = distance;
        best = index;
      }
    });
    setActive({ seriesKey: source.key, index: best });
  };

  return (
    <div className="relative">
      <svg
        viewBox={`0 0 ${W} ${H}`}
        role="img"
        aria-label={ariaLabel}
        className="h-auto w-full touch-none"
        style={{ maxHeight: height * 1.15 }}
        onMouseMove={handleMove}
        onMouseLeave={() => setActive(null)}
      >
        <defs>
          {series.map((s) => (
            <linearGradient key={s.key} id={`${gradientId}-${s.key}`} x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor={s.color} stopOpacity="0.18" />
              <stop offset="100%" stopColor={s.color} stopOpacity="0" />
            </linearGradient>
          ))}
        </defs>
        {geometry.ticks.map((tick) => (
          <g key={tick}>
            <line x1={PAD.left} x2={W - PAD.right} y1={geometry.y(tick)} y2={geometry.y(tick)} stroke="var(--line)" strokeWidth="1" vectorEffect="non-scaling-stroke" />
            <text x={PAD.left - 8} y={geometry.y(tick) + 3.5} textAnchor="end" fontSize="11" fill="var(--ink-muted)">
              {formatNumber(tick, 0)}
            </text>
          </g>
        ))}
        {geometry.xTicks.map((index) => {
          const point = primary?.points[index];
          if (!point) return null;
          return (
            <text key={`x-${index}`} x={geometry.x(new Date(point.date).getTime())} y={H - PAD.bottom + 20} textAnchor="middle" fontSize="11" fill="var(--ink-muted)">
              {formatDate(point.date)}
            </text>
          );
        })}
        {series.map((s) => {
          if (s.points.length === 0) return null;
          const coords = s.points.map((p) => ({ x: geometry.x(new Date(p.date).getTime()), y: geometry.y(p.value) }));
          const path = coords.map((c, i) => `${i === 0 ? "M" : "L"}${c.x.toFixed(1)},${c.y.toFixed(1)}`).join(" ");
          const areaPath = `${path} L${coords[coords.length - 1].x.toFixed(1)},${H - PAD.bottom} L${coords[0].x.toFixed(1)},${H - PAD.bottom} Z`;
          return (
            <g key={s.key}>
              {coords.length > 1 ? <path d={areaPath} className="chart-area" fill={`url(#${gradientId}-${s.key})`} /> : null}
              <path d={path} className="chart-line" pathLength={1} fill="none" stroke={s.color} strokeWidth="2" strokeLinejoin="round" strokeLinecap="round" vectorEffect="non-scaling-stroke" />
              {coords.map((c, i) => (
                <circle
                  key={`${s.key}-${i}`}
                  cx={c.x}
                  cy={c.y}
                  r={active?.seriesKey === s.key && active.index === i ? 5 : 3}
                  fill="var(--surface)"
                  stroke={s.color}
                  strokeWidth="2"
                  vectorEffect="non-scaling-stroke"
                  tabIndex={0}
                  role="button"
                  aria-label={`${s.label} ${formatDate(s.points[i].date)}: ${formatNumber(s.points[i].value)} ${s.unit}`}
                  onFocus={() => setActive({ seriesKey: s.key, index: i })}
                  onBlur={() => setActive(null)}
                />
              ))}
            </g>
          );
        })}
      </svg>
      {activePoint ? (
        <div className="pointer-events-none absolute left-2 top-2 rounded-lg border border-[var(--line)] bg-[var(--surface)] px-2.5 py-1.5 text-xs shadow-[var(--shadow-pop)]">
          <p className="font-medium text-[var(--ink)]">{formatDate(activePoint.date)}</p>
          <p className="text-[var(--ink-muted)]">
            {formatNumber(activePoint.value)} {activePoint.unit}
          </p>
        </div>
      ) : null}
      <div className="mt-1 flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-[var(--ink-muted)]">
        {series.map((s) => (
          <span key={s.key} className="inline-flex items-center gap-1.5">
            <span className="h-2 w-2 rounded-full" style={{ background: s.color }} aria-hidden="true" />
            {s.label} ({s.unit}) · {s.points.length} point{s.points.length === 1 ? "" : "s"}
          </span>
        ))}
      </div>
    </div>
  );
}

export function Sparkline({ points, color = "var(--accent)" }: { points: LabPoint[]; color?: string }) {
  if (points.length < 2) {
    return <span className="text-xs text-[var(--ink-muted)]">No trend</span>;
  }
  const values = points.map((p) => p.value);
  const min = Math.min(...values);
  const max = Math.max(...values);
  const path = points
    .map((point, index) => {
      const x = 2 + (index / (points.length - 1)) * 76;
      const y = 22 - ((point.value - min) / (max - min || 1)) * 18;
      return `${index === 0 ? "M" : "L"}${x.toFixed(1)},${y.toFixed(1)}`;
    })
    .join(" ");
  return (
    <svg width="80" height="26" viewBox="0 0 80 26" aria-hidden="true" className="shrink-0">
      <path d={path} fill="none" stroke={color} strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}
