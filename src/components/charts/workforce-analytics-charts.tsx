"use client";

import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Legend,
  ReferenceLine,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import type { TpacDemandRow } from "@/modules/analytics/domain";
import { SK_CHART_THEME } from "./chart-labels";

interface StatusCount {
  status: string;
  count: number;
}

interface WeakCompetencyItem {
  code: string;
  nameEn: string;
  attempts: number;
  avgScorePercent: number;
  failureRatePercent: number;
}

interface TelemetrySummary {
  OPTIMAL: number;
  TOO_HARD: number;
  TOO_EASY: number;
  LOW_DISCRIMINATION: number;
  INSUFFICIENT_DATA: number;
}

const TELEMETRY_LABELS: Record<keyof TelemetrySummary, { label: string; color: string }> = {
  OPTIMAL: { label: "Optimal", color: SK_CHART_THEME.emerald },
  TOO_HARD: { label: "Too Hard", color: SK_CHART_THEME.crimson },
  TOO_EASY: { label: "Too Easy", color: SK_CHART_THEME.ink },
  LOW_DISCRIMINATION: { label: "Low Disc.", color: SK_CHART_THEME.saffron },
  INSUFFICIENT_DATA: { label: "Insufficient", color: SK_CHART_THEME.slate },
};

const QUESTION_STATUS_COLORS: Record<string, string> = {
  ACTIVE: SK_CHART_THEME.emerald,
  APPROVED: "#0F766E",
  SME_REVIEW: SK_CHART_THEME.amber,
  REVIEW: SK_CHART_THEME.amber,
  DRAFT: SK_CHART_THEME.saffron,
  RETIRED: SK_CHART_THEME.slate,
  REJECTED: SK_CHART_THEME.crimson,
};

const DARK_TOOLTIP_STYLE = {
  backgroundColor: "#0F1115",
  borderColor: "#2A2E35",
  borderRadius: "8px",
  color: "#FFFFFF",
  fontSize: "11px",
  fontFamily: "var(--font-ibm-mono), monospace",
};

export function QuestionBankChart({
  questionsByStatus,
  telemetryHealthSummary,
}: {
  questionsByStatus: StatusCount[];
  telemetryHealthSummary: TelemetrySummary;
}) {
  const telemetryData = (
    Object.keys(TELEMETRY_LABELS) as Array<keyof TelemetrySummary>
  ).map((key) => ({
    key,
    label: TELEMETRY_LABELS[key].label,
    color: TELEMETRY_LABELS[key].color,
    count: telemetryHealthSummary[key],
  }));

  const totalQuestions = questionsByStatus.reduce((s, q) => s + q.count, 0);
  const totalTelemetry = telemetryData.reduce((s, t) => s + t.count, 0);

  return (
    <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
      <div className="rounded-2xl border border-[#D7DCE2] bg-white p-5">
        <h3 className="font-serif text-lg font-normal text-[#0F1115]">
          MCQ Bank Lifecycle States
        </h3>
        <p className="mt-0.5 font-mono text-[11px] text-[#646B75]">
          Governed question distribution across workflow states (n = {totalQuestions}).
        </p>
        {totalQuestions === 0 ? (
          <div className="mt-4 flex h-48 items-center justify-center rounded-xl border border-dashed border-[#D7DCE2] bg-[#F7F8FA] px-4 text-center text-xs text-[#646B75]">
            No question bank items generated yet.
          </div>
        ) : (
          <div className="mt-4 h-[210px] w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart
                data={questionsByStatus}
                margin={{ top: 8, right: 12, left: 0, bottom: 4 }}
              >
                <CartesianGrid
                  strokeDasharray="3 3"
                  stroke={SK_CHART_THEME.grid}
                  vertical={false}
                />
                <XAxis
                  dataKey="status"
                  tick={{
                    fill: SK_CHART_THEME.axisTick,
                    fontSize: 10,
                    fontFamily: "var(--font-ibm-mono), monospace",
                  }}
                  axisLine={{ stroke: SK_CHART_THEME.border }}
                  tickLine={false}
                />
                <YAxis
                  allowDecimals={false}
                  tick={{
                    fill: SK_CHART_THEME.axisTick,
                    fontSize: 11,
                    fontFamily: "var(--font-ibm-mono), monospace",
                  }}
                  axisLine={{ stroke: SK_CHART_THEME.border }}
                  tickLine={false}
                  width={32}
                />
                <Tooltip
                  cursor={{ fill: SK_CHART_THEME.cursor }}
                  contentStyle={DARK_TOOLTIP_STYLE}
                  itemStyle={{ color: "#FFFFFF" }}
                  labelStyle={{ color: "#FDBA74" }}
                />
                <Bar
                  dataKey="count"
                  name="Questions"
                  radius={[4, 4, 0, 0]}
                  maxBarSize={44}
                  isAnimationActive={false}
                >
                  {questionsByStatus.map((entry) => (
                    <Cell
                      key={entry.status}
                      fill={QUESTION_STATUS_COLORS[entry.status] ?? SK_CHART_THEME.ink}
                    />
                  ))}
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          </div>
        )}
      </div>

      <div className="rounded-2xl border border-[#D7DCE2] bg-white p-5">
        <h3 className="font-serif text-lg font-normal text-[#0F1115]">
          Item Telemetry Health (CTT)
        </h3>
        <p className="mt-0.5 font-mono text-[11px] text-[#646B75]">
          Classical Test Theory difficulty &amp; discrimination classification (n = {totalTelemetry}).
        </p>
        {totalTelemetry === 0 ? (
          <div className="mt-4 flex h-48 items-center justify-center rounded-xl border border-dashed border-[#D7DCE2] bg-[#F7F8FA] px-4 text-center text-xs text-[#646B75]">
            No exam attempt responses recorded for item telemetry yet.
          </div>
        ) : (
          <div className="mt-4 h-[210px] w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart
                data={telemetryData}
                layout="vertical"
                margin={{ top: 4, right: 20, left: 16, bottom: 4 }}
              >
                <CartesianGrid
                  strokeDasharray="3 3"
                  stroke={SK_CHART_THEME.grid}
                  horizontal={false}
                />
                <XAxis
                  type="number"
                  allowDecimals={false}
                  tick={{
                    fill: SK_CHART_THEME.axisTick,
                    fontSize: 11,
                    fontFamily: "var(--font-ibm-mono), monospace",
                  }}
                  axisLine={{ stroke: SK_CHART_THEME.border }}
                  tickLine={false}
                />
                <YAxis
                  type="category"
                  dataKey="label"
                  tick={{
                    fill: SK_CHART_THEME.ink,
                    fontSize: 11,
                    fontFamily: "var(--font-ibm-mono), monospace",
                  }}
                  axisLine={{ stroke: SK_CHART_THEME.border }}
                  tickLine={false}
                  width={90}
                />
                <Tooltip
                  cursor={{ fill: SK_CHART_THEME.cursor }}
                  contentStyle={DARK_TOOLTIP_STYLE}
                  itemStyle={{ color: "#FFFFFF" }}
                  labelStyle={{ color: "#FDBA74" }}
                />
                <Bar
                  dataKey="count"
                  name="Items"
                  radius={[0, 4, 4, 0]}
                  maxBarSize={22}
                  isAnimationActive={false}
                >
                  {telemetryData.map((entry) => (
                    <Cell key={entry.key} fill={entry.color} />
                  ))}
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          </div>
        )}
      </div>
    </div>
  );
}

function WeakCompTooltip({
  active,
  payload,
}: {
  active?: boolean;
  payload?: ReadonlyArray<{ payload?: WeakCompetencyItem }>;
}) {
  if (!active || !payload || payload.length === 0) return null;
  const item = payload[0]?.payload;
  if (!item) return null;

  return (
    <div className="rounded-lg border border-white/10 bg-[#0F1115] px-3.5 py-2.5 text-xs text-white shadow-xl">
      <p className="font-mono font-bold text-[#FF5A1F]">{item.code}</p>
      <p className="text-slate-200">{item.nameEn}</p>
      <dl className="mt-1.5 space-y-0.5 font-mono tabular-nums text-slate-300">
        <div className="flex justify-between gap-4">
          <dt>Avg Score</dt>
          <dd className="font-bold text-white">{item.avgScorePercent}%</dd>
        </div>
        <div className="flex justify-between gap-4">
          <dt>Fail Rate (&lt;65%)</dt>
          <dd className="font-bold text-red-400">{item.failureRatePercent}%</dd>
        </div>
        <div className="flex justify-between gap-4">
          <dt>Attempts</dt>
          <dd>{item.attempts}</dd>
        </div>
      </dl>
    </div>
  );
}

export function CohortWeakCompetenciesChart({
  items,
}: {
  items: WeakCompetencyItem[];
}) {
  const topItems = items.slice(0, 8);

  return (
    <div className="rounded-2xl border border-[#D7DCE2] bg-white p-5">
      <h3 className="font-serif text-lg font-normal text-[#0F1115]">
        Cohort Average Score by Competency (%)
      </h3>
      <p className="mt-0.5 font-mono text-[11px] text-[#646B75]">
        Lowest-scoring competencies across diagnostics and governed exams (65% threshold).
      </p>
      {topItems.length === 0 ? (
        <div className="mt-4 flex h-48 items-center justify-center rounded-xl border border-dashed border-[#D7DCE2] bg-[#F7F8FA] px-4 text-center text-xs text-[#646B75]">
          No diagnostic or exam attempts recorded yet.
        </div>
      ) : (
        <div className="mt-4 h-[250px] w-full">
          <ResponsiveContainer width="100%" height="100%">
            <BarChart
              data={topItems}
              layout="vertical"
              margin={{ top: 4, right: 20, left: 10, bottom: 4 }}
            >
              <CartesianGrid
                strokeDasharray="3 3"
                stroke={SK_CHART_THEME.grid}
                horizontal={false}
              />
              <XAxis
                type="number"
                domain={[0, 100]}
                tickFormatter={(v: number) => `${v}%`}
                tick={{
                  fill: SK_CHART_THEME.axisTick,
                  fontSize: 11,
                  fontFamily: "var(--font-ibm-mono), monospace",
                }}
                axisLine={{ stroke: SK_CHART_THEME.border }}
                tickLine={false}
              />
              <YAxis
                type="category"
                dataKey="code"
                tick={{
                  fill: SK_CHART_THEME.ink,
                  fontSize: 11,
                  fontFamily: "var(--font-ibm-mono), monospace",
                }}
                axisLine={{ stroke: SK_CHART_THEME.border }}
                tickLine={false}
                width={82}
              />
              <Tooltip
                content={<WeakCompTooltip />}
                cursor={{ fill: SK_CHART_THEME.cursor }}
              />
              <ReferenceLine
                x={65}
                stroke={SK_CHART_THEME.crimson}
                strokeDasharray="4 3"
                label={{
                  value: "65%",
                  position: "top",
                  fill: SK_CHART_THEME.crimson,
                  fontSize: 10,
                }}
              />
              <Bar
                dataKey="avgScorePercent"
                name="Avg Score %"
                radius={[0, 4, 4, 0]}
                maxBarSize={22}
                isAnimationActive={false}
              >
                {topItems.map((entry) => (
                  <Cell
                    key={entry.code}
                    fill={
                      entry.avgScorePercent < 50
                        ? SK_CHART_THEME.crimson
                        : entry.avgScorePercent < 65
                          ? SK_CHART_THEME.saffron
                          : SK_CHART_THEME.emerald
                    }
                  />
                ))}
              </Bar>
            </BarChart>
          </ResponsiveContainer>
        </div>
      )}
    </div>
  );
}

function TpacTooltip({
  active,
  payload,
}: {
  active?: boolean;
  payload?: ReadonlyArray<{ payload?: TpacDemandRow }>;
}) {
  if (!active || !payload || payload.length === 0) return null;
  const row = payload[0]?.payload;
  if (!row) return null;

  return (
    <div className="rounded-lg border border-white/10 bg-[#0F1115] px-3.5 py-2.5 text-xs text-white shadow-xl">
      <p className="font-mono font-bold text-[#FF5A1F]">{row.batchCode}</p>
      <p className="text-slate-200">{row.courseTitle}</p>
      <dl className="mt-1.5 space-y-0.5 font-mono tabular-nums text-slate-300">
        <div className="flex justify-between gap-4">
          <dt>Competency</dt>
          <dd>{row.competencyCode}</dd>
        </div>
        <div className="flex justify-between gap-4">
          <dt>Open Seats</dt>
          <dd className="font-bold text-emerald-400">
            {row.openSeats} / {row.seatCapacity}
          </dd>
        </div>
        <div className="flex justify-between gap-4">
          <dt>Gap Demand</dt>
          <dd className="font-bold text-[#FDBA74]">{row.estimatedDemand}</dd>
        </div>
        <div className="flex justify-between gap-4 border-t border-white/10 pt-0.5">
          <dt>Shortfall</dt>
          <dd className="font-bold text-red-400">{row.shortfall}</dd>
        </div>
      </dl>
    </div>
  );
}

export function TpacCapacityChart({ rows }: { rows: TpacDemandRow[] }) {
  return (
    <div className="rounded-2xl border border-[#D7DCE2] bg-white p-5">
      <h3 className="font-serif text-lg font-normal text-[#0F1115]">
        TPAC Seat Capacity vs. Estimated Gap Demand
      </h3>
      <p className="mt-0.5 font-mono text-[11px] text-[#646B75]">
        Open batch capacity compared against live role-benchmark gaps per competency.
      </p>
      {rows.length === 0 ? (
        <div className="mt-4 flex h-48 items-center justify-center rounded-xl border border-dashed border-[#D7DCE2] bg-[#F7F8FA] px-4 text-center text-xs text-[#646B75]">
          No upcoming TPAC training batches scheduled yet.
        </div>
      ) : (
        <div className="mt-4 h-[250px] w-full">
          <ResponsiveContainer width="100%" height="100%">
            <BarChart
              data={rows}
              margin={{ top: 8, right: 16, left: 0, bottom: 4 }}
              barGap={4}
            >
              <CartesianGrid
                strokeDasharray="3 3"
                stroke={SK_CHART_THEME.grid}
                vertical={false}
              />
              <XAxis
                dataKey="batchCode"
                tick={{
                  fill: SK_CHART_THEME.axisTick,
                  fontSize: 10,
                  fontFamily: "var(--font-ibm-mono), monospace",
                }}
                axisLine={{ stroke: SK_CHART_THEME.border }}
                tickLine={false}
              />
              <YAxis
                allowDecimals={false}
                tick={{
                  fill: SK_CHART_THEME.axisTick,
                  fontSize: 11,
                  fontFamily: "var(--font-ibm-mono), monospace",
                }}
                axisLine={{ stroke: SK_CHART_THEME.border }}
                tickLine={false}
                width={36}
              />
              <Tooltip
                content={<TpacTooltip />}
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
                dataKey="openSeats"
                name="Open Seats"
                fill={SK_CHART_THEME.emerald}
                radius={[4, 4, 0, 0]}
                maxBarSize={32}
                isAnimationActive={false}
              />
              <Bar
                dataKey="estimatedDemand"
                name="Gap Demand"
                fill={SK_CHART_THEME.saffron}
                radius={[4, 4, 0, 0]}
                maxBarSize={32}
                isAnimationActive={false}
              />
            </BarChart>
          </ResponsiveContainer>
        </div>
      )}
    </div>
  );
}
