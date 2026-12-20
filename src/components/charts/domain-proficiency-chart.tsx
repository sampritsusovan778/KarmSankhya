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
import type { DomainGapProfileRow } from "@/modules/analytics/domain";
import {
  SK_CHART_THEME,
  formatDomainFull,
  formatDomainShort,
} from "./chart-labels";

interface DomainProficiencyChartProps {
  data: DomainGapProfileRow[];
}

interface ChartDatum {
  domain: string;
  shortLabel: string;
  fullLabel: string;
  avgEffectiveLevel: number;
  avgTargetLevel: number;
  avgConfidencePct: number;
  metCount: number;
  gapCount: number;
  benchmarkCount: number;
}

function CustomTooltip({
  active,
  payload,
}: {
  active?: boolean;
  payload?: ReadonlyArray<{ payload?: ChartDatum }>;
}) {
  if (!active || !payload || payload.length === 0) return null;
  const datum = payload[0]?.payload;
  if (!datum) return null;

  const delta = Number((datum.avgEffectiveLevel - datum.avgTargetLevel).toFixed(2));

  return (
    <div className="rounded-lg border border-white/10 bg-[#0F1115] px-3.5 py-2.5 text-xs text-white shadow-xl">
      <p className="font-semibold text-white">{datum.fullLabel}</p>
      <dl className="mt-1.5 space-y-1 font-mono tabular-nums text-slate-300">
        <div className="flex justify-between gap-4">
          <dt>Effective Avg</dt>
          <dd className="font-bold text-[#FF5A1F]">L{datum.avgEffectiveLevel.toFixed(2)}</dd>
        </div>
        <div className="flex justify-between gap-4">
          <dt>Target Avg</dt>
          <dd className="font-semibold text-white">L{datum.avgTargetLevel.toFixed(2)}</dd>
        </div>
        <div className="flex justify-between gap-4">
          <dt>Delta</dt>
          <dd className={`font-bold ${delta >= 0 ? "text-emerald-400" : "text-red-400"}`}>
            {delta > 0 ? "+" : ""}
            {delta.toFixed(2)}L
          </dd>
        </div>
        <div className="flex justify-between gap-4 border-t border-white/10 pt-1">
          <dt>Avg Confidence</dt>
          <dd className="font-semibold text-white">{datum.avgConfidencePct}%</dd>
        </div>
        <div className="flex justify-between gap-4">
          <dt>Benchmarks</dt>
          <dd>
            {datum.metCount} met · {datum.gapCount} gap ({datum.benchmarkCount})
          </dd>
        </div>
      </dl>
    </div>
  );
}

export function DomainProficiencyChart({ data }: DomainProficiencyChartProps) {
  const totalBenchmarks = data.reduce((sum, row) => sum + row.benchmarkCount, 0);

  if (totalBenchmarks === 0) {
    return (
      <div className="rounded-2xl border border-[#D7DCE2] bg-white p-5">
        <h3 className="font-serif text-lg font-normal text-[#0F1115]">
          Efficiency vs Execution
        </h3>
        <div className="mt-4 flex h-56 items-center justify-center rounded-xl border border-dashed border-[#D7DCE2] bg-[#F7F8FA] px-4 text-center text-xs text-[#646B75]">
          No role benchmarks configured for this profile yet.
        </div>
      </div>
    );
  }

  const chartData: ChartDatum[] = data.map((row) => ({
    domain: row.domain,
    shortLabel: formatDomainShort(row.domain),
    fullLabel: formatDomainFull(row.domain),
    avgEffectiveLevel: row.avgEffectiveLevel,
    avgTargetLevel: row.avgTargetLevel,
    avgConfidencePct: row.avgConfidencePct,
    metCount: row.metCount,
    gapCount: row.gapCount,
    benchmarkCount: row.benchmarkCount,
  }));

  return (
    <div className="rounded-2xl border border-[#D7DCE2] bg-white p-5">
      <div>
        <h3 className="font-serif text-lg font-normal text-[#0F1115]">
          Efficiency vs Execution
        </h3>
        <p className="mt-0.5 font-mono text-[11px] text-[#646B75]">
          Average verified proficiency vs target across {totalBenchmarks} benchmark
          {totalBenchmarks === 1 ? "" : "s"}.
        </p>
      </div>

      <div className="mt-4 h-[270px] w-full">
        <ResponsiveContainer width="100%" height="100%">
          <BarChart
            data={chartData}
            margin={{ top: 8, right: 16, left: 0, bottom: 4 }}
            barGap={6}
          >
            <CartesianGrid
              strokeDasharray="3 3"
              stroke={SK_CHART_THEME.grid}
              vertical={false}
            />
            <XAxis
              dataKey="shortLabel"
              tick={{
                fill: SK_CHART_THEME.axisTick,
                fontSize: 11,
                fontFamily: "var(--font-ibm-mono), monospace",
              }}
              axisLine={{ stroke: SK_CHART_THEME.border }}
              tickLine={false}
            />
            <YAxis
              domain={[0, 5]}
              ticks={[0, 1, 2, 3, 4, 5]}
              tickFormatter={(v: number) => `L${v}`}
              tick={{
                fill: SK_CHART_THEME.axisTick,
                fontSize: 11,
                fontFamily: "var(--font-ibm-mono), monospace",
              }}
              axisLine={{ stroke: SK_CHART_THEME.border }}
              tickLine={false}
              width={38}
            />
            <Tooltip
              content={<CustomTooltip />}
              cursor={{ fill: SK_CHART_THEME.cursor }}
            />
            <Legend
              wrapperStyle={{
                fontSize: "11px",
                color: SK_CHART_THEME.ink,
                fontFamily: "var(--font-ibm-mono), monospace",
              }}
            />
            <Bar
              dataKey="avgEffectiveLevel"
              name="Current Effective"
              fill={SK_CHART_THEME.saffron}
              radius={[4, 4, 0, 0]}
              maxBarSize={36}
              isAnimationActive={false}
            />
            <Bar
              dataKey="avgTargetLevel"
              name="Benchmark Target"
              fill={SK_CHART_THEME.ink}
              radius={[4, 4, 0, 0]}
              maxBarSize={36}
              isAnimationActive={false}
            />
          </BarChart>
        </ResponsiveContainer>
      </div>
    </div>
  );
}
