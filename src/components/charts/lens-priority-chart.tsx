"use client";

import {
  Cell,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
} from "recharts";
import type { PriorityDistributionRow } from "@/modules/analytics/domain";
import type { BenchmarkKind } from "@/modules/competency/domain";
import { LENS_LABELS, PRIORITY_COLORS } from "./chart-labels";

interface LensSummaryInput {
  total: number;
  met: number;
  gaps: number;
}

interface LensPriorityChartProps {
  byLens: Record<BenchmarkKind, LensSummaryInput>;
  priorityDistribution: PriorityDistributionRow[];
}

interface PrioritySlice {
  name: string;
  value: number;
  pct: number;
  color: string;
}

function PriorityTooltip({
  active,
  payload,
}: {
  active?: boolean;
  payload?: ReadonlyArray<{ payload?: PrioritySlice }>;
}) {
  if (!active || !payload || payload.length === 0) return null;
  const slice = payload[0]?.payload;
  if (!slice) return null;

  return (
    <div className="rounded-md border border-slate-300 bg-white px-3 py-2 text-xs shadow-sm">
      <div className="flex items-center gap-2">
        <span
          className="inline-block h-2.5 w-2.5 rounded-full"
          style={{ backgroundColor: slice.color }}
          aria-hidden="true"
        />
        <span className="font-semibold text-slate-900">{slice.name}</span>
      </div>
      <p className="mt-1 font-mono tabular-nums text-slate-700">
        <strong className="text-slate-900">{slice.value}</strong> benchmark
        {slice.value === 1 ? "" : "s"} ({slice.pct}%)
      </p>
    </div>
  );
}

const LENS_ACCENTS: Record<BenchmarkKind, { met: string; track: string; badge: string }> = {
  CURRENT_ROLE: { met: "#1e3a8a", track: "#dbeafe", badge: "text-blue-900 bg-blue-50 border-blue-200" },
  DIVISIONAL_MANDATE: { met: "#047857", track: "#d1fae5", badge: "text-emerald-900 bg-emerald-50 border-emerald-200" },
  CAREER_PROGRESSION: { met: "#b45309", track: "#fef3c7", badge: "text-amber-900 bg-amber-50 border-amber-200" },
};

function LensRadialGauge({
  lens,
  label,
  met,
  gaps,
  total,
}: {
  lens: BenchmarkKind;
  label: string;
  met: number;
  gaps: number;
  total: number;
}) {
  const pct = total === 0 ? 0 : Math.round((met / total) * 100);
  const accent = LENS_ACCENTS[lens];
  const radius = 38;
  const stroke = 9;
  const circumference = 2 * Math.PI * radius;
  const dashOffset = circumference - (pct / 100) * circumference;

  return (
    <div
      className="flex flex-col items-center rounded-lg border border-slate-100 bg-slate-50/70 px-3 py-4 text-center"
      aria-label={`${label}: ${pct}% met (${met} of ${total})`}
    >
      <div className="relative h-24 w-24">
        <svg viewBox="0 0 100 100" className="h-full w-full -rotate-90">
          <circle
            cx="50"
            cy="50"
            r={radius}
            fill="none"
            stroke={accent.track}
            strokeWidth={stroke}
          />
          <circle
            cx="50"
            cy="50"
            r={radius}
            fill="none"
            stroke={accent.met}
            strokeWidth={stroke}
            strokeLinecap="round"
            strokeDasharray={circumference}
            strokeDashoffset={dashOffset}
          />
        </svg>
        <div className="absolute inset-0 flex flex-col items-center justify-center">
          <span className="font-mono text-lg font-bold tabular-nums text-slate-900">
            {pct}%
          </span>
          <span className="font-mono text-[10px] text-slate-500">
            {met}/{total}
          </span>
        </div>
      </div>

      <p className="mt-2.5 text-xs font-bold leading-tight text-slate-900">{label}</p>
      <span
        className={`mt-1.5 inline-flex rounded-full border px-2 py-0.5 font-mono text-[10px] font-semibold tabular-nums ${accent.badge}`}
      >
        {gaps} open {gaps === 1 ? "gap" : "gaps"}
      </span>
    </div>
  );
}

export function LensPriorityChart({
  byLens,
  priorityDistribution,
}: LensPriorityChartProps) {
  const lensOrder: readonly BenchmarkKind[] = [
    "CURRENT_ROLE",
    "DIVISIONAL_MANDATE",
    "CAREER_PROGRESSION",
  ];

  const lensData = lensOrder.map((lens) => ({
    lens,
    label: LENS_LABELS[lens]?.full ?? lens,
    met: byLens[lens].met,
    gaps: byLens[lens].gaps,
    total: byLens[lens].total,
  }));

  const totalLensBenchmarks = lensData.reduce((sum, d) => sum + d.total, 0);
  const totalPriorityCount = priorityDistribution.reduce(
    (sum, row) => sum + row.count,
    0
  );

  const nonZeroSlices: PrioritySlice[] = priorityDistribution
    .filter((row) => row.count > 0)
    .map((row) => ({
      name: row.priority,
      value: row.count,
      pct: totalPriorityCount === 0 ? 0 : Math.round((row.count / totalPriorityCount) * 100),
      color: PRIORITY_COLORS[row.priority],
    }));

  if (totalLensBenchmarks === 0 && totalPriorityCount === 0) {
    return (
      <div className="rounded-lg border border-slate-200 bg-white p-5">
        <h3 className="text-sm font-bold text-slate-900">
          Benchmark Lenses &amp; Gap Priority Distribution
        </h3>
        <div className="mt-4 flex h-56 items-center justify-center rounded-md border border-dashed border-slate-300 bg-slate-50 px-4 text-center text-xs text-slate-600">
          No benchmark lens or gap priority data available yet.
        </div>
      </div>
    );
  }

  return (
    <div className="rounded-lg border border-slate-200 bg-white p-5">
      <div>
        <h3 className="text-sm font-bold text-slate-900">
          Benchmark Lenses &amp; Gap Priority Distribution
        </h3>
        <p className="mt-0.5 text-xs text-slate-600">
          Circular readiness rings across all 3 statutory lenses and severity donut breakdown.
        </p>
      </div>

      <div className="mt-5 grid grid-cols-1 gap-6 lg:grid-cols-12">
        {/* Left: 3 Circular Radial Progress Gauges */}
        <div className="flex flex-col justify-center lg:col-span-7">
          <p className="mb-3 text-[11px] font-semibold uppercase tracking-wide text-slate-600">
            Statutory Lens Readiness
          </p>
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
            {lensData.map((d) => (
              <LensRadialGauge
                key={d.lens}
                lens={d.lens}
                label={d.label}
                met={d.met}
                gaps={d.gaps}
                total={d.total}
              />
            ))}
          </div>
        </div>

        {/* Right: Circular Donut Chart for Gap Priority */}
        <div className="flex flex-col items-center justify-center border-t border-slate-100 pt-4 lg:col-span-5 lg:border-l lg:border-t-0 lg:pl-5 lg:pt-0">
          <p className="mb-2 self-start text-[11px] font-semibold uppercase tracking-wide text-slate-600 lg:self-center">
            Gap Priority Donut
          </p>
          <div className="relative h-[180px] w-full max-w-[200px]">
            <ResponsiveContainer width="100%" height="100%">
              <PieChart>
                <Pie
                  data={nonZeroSlices}
                  dataKey="value"
                  nameKey="name"
                  cx="50%"
                  cy="50%"
                  innerRadius={52}
                  outerRadius={78}
                  paddingAngle={nonZeroSlices.length > 1 ? 3 : 0}
                  stroke="#ffffff"
                  strokeWidth={2}
                  isAnimationActive={false}
                >
                  {nonZeroSlices.map((slice) => (
                    <Cell key={slice.name} fill={slice.color} />
                  ))}
                </Pie>
                <Tooltip content={<PriorityTooltip />} />
              </PieChart>
            </ResponsiveContainer>
            <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center">
              <span className="font-mono text-2xl font-bold tabular-nums text-slate-900">
                {totalPriorityCount}
              </span>
              <span className="text-[10px] font-semibold uppercase tracking-wider text-slate-500">
                Total
              </span>
            </div>
          </div>

          <ul className="mt-2 flex flex-wrap justify-center gap-1.5">
            {priorityDistribution.map((row) => {
              const pct =
                totalPriorityCount === 0
                  ? 0
                  : Math.round((row.count / totalPriorityCount) * 100);
              return (
                <li
                  key={row.priority}
                  className="inline-flex items-center gap-1.5 rounded-full border border-slate-200 bg-slate-50 px-2.5 py-0.5 text-[11px]"
                >
                  <span
                    className="h-2 w-2 rounded-full"
                    style={{ backgroundColor: PRIORITY_COLORS[row.priority] }}
                    aria-hidden="true"
                  />
                  <span className="font-semibold text-slate-800">{row.priority}</span>
                  <span className="font-mono tabular-nums text-slate-600">
                    {row.count} ({pct}%)
                  </span>
                </li>
              );
            })}
          </ul>
        </div>
      </div>
    </div>
  );
}
