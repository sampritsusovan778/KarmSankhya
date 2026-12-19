"use client";

import {
  Bar,
  BarChart,
  CartesianGrid,
  Legend,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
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

interface LensDatum {
  lens: string;
  label: string;
  met: number;
  gaps: number;
  total: number;
}

function LensTooltip({
  active,
  payload,
}: {
  active?: boolean;
  payload?: ReadonlyArray<{ payload?: LensDatum }>;
}) {
  if (!active || !payload || payload.length === 0) return null;
  const datum = payload[0]?.payload;
  if (!datum) return null;

  return (
    <div className="rounded-md border border-slate-300 bg-white px-3 py-2 text-xs shadow-sm">
      <p className="font-semibold text-slate-900">{datum.label}</p>
      <dl className="mt-1 space-y-0.5 font-mono tabular-nums text-slate-700">
        <div className="flex justify-between gap-4">
          <dt className="text-emerald-800">Met</dt>
          <dd className="font-bold">{datum.met}</dd>
        </div>
        <div className="flex justify-between gap-4">
          <dt className="text-red-800">Open Gaps</dt>
          <dd className="font-bold">{datum.gaps}</dd>
        </div>
        <div className="flex justify-between gap-4 border-t border-slate-100 pt-0.5">
          <dt className="text-slate-600">Total</dt>
          <dd className="font-semibold text-slate-900">{datum.total}</dd>
        </div>
      </dl>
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

  const lensData: LensDatum[] = lensOrder.map((lens) => ({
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
          Met vs. open benchmarks across all 3 statutory lenses and exact severity counts.
        </p>
      </div>

      <div className="mt-4 grid grid-cols-1 gap-5 lg:grid-cols-12">
        <div className="h-[220px] w-full lg:col-span-7">
          <ResponsiveContainer width="100%" height="100%">
            <BarChart
              data={lensData}
              margin={{ top: 8, right: 12, left: 0, bottom: 4 }}
            >
              <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" vertical={false} />
              <XAxis
                dataKey="label"
                tick={{ fill: "#334155", fontSize: 11 }}
                axisLine={{ stroke: "#cbd5e1" }}
                tickLine={false}
              />
              <YAxis
                allowDecimals={false}
                tick={{ fill: "#334155", fontSize: 12 }}
                axisLine={{ stroke: "#cbd5e1" }}
                tickLine={false}
                width={32}
              />
              <Tooltip content={<LensTooltip />} cursor={{ fill: "#f1f5f9" }} />
              <Legend wrapperStyle={{ fontSize: "12px", color: "#334155" }} />
              <Bar
                dataKey="met"
                name="Met"
                stackId="lens"
                fill="#047857"
                maxBarSize={42}
                isAnimationActive={false}
              />
              <Bar
                dataKey="gaps"
                name="Open Gaps"
                stackId="lens"
                fill="#b91c1c"
                radius={[3, 3, 0, 0]}
                maxBarSize={42}
                isAnimationActive={false}
              />
            </BarChart>
          </ResponsiveContainer>
        </div>

        <div className="flex flex-col justify-center space-y-2.5 border-t border-slate-100 pt-4 lg:col-span-5 lg:border-l lg:border-t-0 lg:pl-5 lg:pt-0">
          <p className="text-[11px] font-semibold uppercase tracking-wide text-slate-600">
            Gap Priority Distribution (n = {totalPriorityCount})
          </p>
          <ul className="space-y-2">
            {priorityDistribution.map((row) => {
              const pct =
                totalPriorityCount === 0
                  ? 0
                  : Math.round((row.count / totalPriorityCount) * 100);
              const color = PRIORITY_COLORS[row.priority];
              return (
                <li key={row.priority} className="space-y-1">
                  <div className="flex items-center justify-between text-xs">
                    <span className="font-semibold text-slate-800">{row.priority}</span>
                    <span className="font-mono tabular-nums text-slate-700">
                      <strong className="text-slate-900">{row.count}</strong> ({pct}%)
                    </span>
                  </div>
                  <div className="h-2 w-full overflow-hidden rounded-sm bg-slate-100">
                    <div
                      className="h-full rounded-sm"
                      style={{
                        width: `${pct}%`,
                        backgroundColor: color,
                      }}
                      aria-hidden="true"
                    />
                  </div>
                </li>
              );
            })}
          </ul>
        </div>
      </div>
    </div>
  );
}
