"use client";

import { useState } from "react";
import {
  Bar,
  BarChart,
  CartesianGrid,
  Legend,
  PolarAngleAxis,
  PolarGrid,
  PolarRadiusAxis,
  Radar,
  RadarChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import type { DomainGapProfileRow } from "@/modules/analytics/domain";
import { formatDomainFull, formatDomainShort } from "./chart-labels";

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
    <div className="rounded-md border border-slate-300 bg-white px-3 py-2.5 text-xs shadow-sm">
      <p className="font-semibold text-slate-900">{datum.fullLabel}</p>
      <dl className="mt-1.5 space-y-1 font-mono tabular-nums text-slate-700">
        <div className="flex justify-between gap-4">
          <dt className="text-slate-600">Effective Avg</dt>
          <dd className="font-bold text-blue-900">L{datum.avgEffectiveLevel.toFixed(2)}</dd>
        </div>
        <div className="flex justify-between gap-4">
          <dt className="text-slate-600">Target Avg</dt>
          <dd className="font-semibold text-slate-900">L{datum.avgTargetLevel.toFixed(2)}</dd>
        </div>
        <div className="flex justify-between gap-4">
          <dt className="text-slate-600">Delta</dt>
          <dd
            className={`font-bold ${
              delta >= 0 ? "text-emerald-800" : "text-red-800"
            }`}
          >
            {delta > 0 ? "+" : ""}
            {delta.toFixed(2)}L
          </dd>
        </div>
        <div className="flex justify-between gap-4 border-t border-slate-100 pt-1">
          <dt className="text-slate-600">Avg Confidence</dt>
          <dd className="font-semibold text-slate-900">{datum.avgConfidencePct}%</dd>
        </div>
        <div className="flex justify-between gap-4">
          <dt className="text-slate-600">Benchmarks</dt>
          <dd className="text-slate-800">
            {datum.metCount} met · {datum.gapCount} gap ({datum.benchmarkCount})
          </dd>
        </div>
      </dl>
    </div>
  );
}

export function DomainProficiencyChart({ data }: DomainProficiencyChartProps) {
  const [viewMode, setViewMode] = useState<"bar" | "radar">("bar");

  const totalBenchmarks = data.reduce((sum, row) => sum + row.benchmarkCount, 0);

  if (totalBenchmarks === 0) {
    return (
      <div className="rounded-lg border border-slate-200 bg-white p-5">
        <h3 className="text-sm font-bold text-slate-900">
          FRAC Domain Proficiency: Effective vs. Target (L0–L5)
        </h3>
        <div className="mt-4 flex h-56 items-center justify-center rounded-md border border-dashed border-slate-300 bg-slate-50 px-4 text-center text-xs text-slate-600">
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
    <div className="rounded-lg border border-slate-200 bg-white p-5">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h3 className="text-sm font-bold text-slate-900">
            FRAC Domain Proficiency: Effective vs. Target (L0–L5)
          </h3>
          <p className="mt-0.5 text-xs text-slate-600">
            Average verified proficiency against benchmark target across {totalBenchmarks} role
            benchmark{totalBenchmarks === 1 ? "" : "s"}.
          </p>
        </div>

        <div
          className="inline-flex rounded-md border border-slate-300 bg-slate-50 p-0.5"
          role="group"
          aria-label="Chart display mode"
        >
          <button
            type="button"
            aria-pressed={viewMode === "bar"}
            onClick={() => setViewMode("bar")}
            className={`rounded px-2.5 py-1 text-xs font-semibold transition-colors ${
              viewMode === "bar"
                ? "bg-blue-900 text-white"
                : "text-slate-700 hover:bg-slate-200"
            }`}
          >
            Bar
          </button>
          <button
            type="button"
            aria-pressed={viewMode === "radar"}
            onClick={() => setViewMode("radar")}
            className={`rounded px-2.5 py-1 text-xs font-semibold transition-colors ${
              viewMode === "radar"
                ? "bg-blue-900 text-white"
                : "text-slate-700 hover:bg-slate-200"
            }`}
          >
            Radar
          </button>
        </div>
      </div>

      <div className="mt-4 h-[270px] w-full">
        <ResponsiveContainer width="100%" height="100%">
          {viewMode === "bar" ? (
            <BarChart
              data={chartData}
              margin={{ top: 8, right: 16, left: 0, bottom: 4 }}
              barGap={6}
            >
              <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" vertical={false} />
              <XAxis
                dataKey="shortLabel"
                tick={{ fill: "#334155", fontSize: 12 }}
                axisLine={{ stroke: "#cbd5e1" }}
                tickLine={false}
              />
              <YAxis
                domain={[0, 5]}
                ticks={[0, 1, 2, 3, 4, 5]}
                tickFormatter={(v: number) => `L${v}`}
                tick={{ fill: "#334155", fontSize: 12 }}
                axisLine={{ stroke: "#cbd5e1" }}
                tickLine={false}
                width={38}
              />
              <Tooltip content={<CustomTooltip />} cursor={{ fill: "#f1f5f9" }} />
              <Legend wrapperStyle={{ fontSize: "12px", color: "#334155" }} />
              <Bar
                dataKey="avgEffectiveLevel"
                name="Current Effective"
                fill="#1e3a8a"
                radius={[3, 3, 0, 0]}
                maxBarSize={36}
                isAnimationActive={false}
              />
              <Bar
                dataKey="avgTargetLevel"
                name="Benchmark Target"
                fill="#64748b"
                radius={[3, 3, 0, 0]}
                maxBarSize={36}
                isAnimationActive={false}
              />
            </BarChart>
          ) : (
            <RadarChart data={chartData} outerRadius="72%">
              <PolarGrid stroke="#cbd5e1" />
              <PolarAngleAxis
                dataKey="shortLabel"
                tick={{ fill: "#334155", fontSize: 12 }}
              />
              <PolarRadiusAxis
                angle={90}
                domain={[0, 5]}
                tickCount={6}
                tickFormatter={(v: number) => `L${v}`}
                tick={{ fill: "#475569", fontSize: 11 }}
              />
              <Radar
                name="Benchmark Target"
                dataKey="avgTargetLevel"
                stroke="#475569"
                strokeWidth={2}
                strokeDasharray="4 3"
                fill="#64748b"
                fillOpacity={0.1}
                isAnimationActive={false}
              />
              <Radar
                name="Current Effective"
                dataKey="avgEffectiveLevel"
                stroke="#1e3a8a"
                strokeWidth={2}
                fill="#1e3a8a"
                fillOpacity={0.22}
                isAnimationActive={false}
              />
              <Tooltip content={<CustomTooltip />} />
              <Legend wrapperStyle={{ fontSize: "12px", color: "#334155" }} />
            </RadarChart>
          )}
        </ResponsiveContainer>
      </div>
    </div>
  );
}
