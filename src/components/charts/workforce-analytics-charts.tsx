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
  OPTIMAL: { label: "Optimal", color: "#047857" },
  TOO_HARD: { label: "Too Hard", color: "#b91c1c" },
  TOO_EASY: { label: "Too Easy", color: "#1d4ed8" },
  LOW_DISCRIMINATION: { label: "Low Disc.", color: "#b45309" },
  INSUFFICIENT_DATA: { label: "Insufficient", color: "#64748b" },
};

const QUESTION_STATUS_COLORS: Record<string, string> = {
  ACTIVE: "#047857",
  APPROVED: "#0f766e",
  SME_REVIEW: "#b45309",
  REVIEW: "#b45309",
  DRAFT: "#1d4ed8",
  RETIRED: "#64748b",
  REJECTED: "#b91c1c",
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
      <div className="rounded-lg border border-slate-200 bg-white p-5">
        <h3 className="text-sm font-bold text-slate-900">
          MCQ Bank Lifecycle States
        </h3>
        <p className="mt-0.5 text-xs text-slate-600">
          Governed question distribution across workflow states (n = {totalQuestions}).
        </p>
        {totalQuestions === 0 ? (
          <div className="mt-4 flex h-48 items-center justify-center rounded-md border border-dashed border-slate-300 bg-slate-50 px-4 text-center text-xs text-slate-600">
            No question bank items generated yet.
          </div>
        ) : (
          <div className="mt-4 h-[210px] w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart
                data={questionsByStatus}
                margin={{ top: 8, right: 12, left: 0, bottom: 4 }}
              >
                <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" vertical={false} />
                <XAxis
                  dataKey="status"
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
                <Tooltip
                  cursor={{ fill: "#f1f5f9" }}
                  contentStyle={{
                    fontSize: "12px",
                    borderColor: "#cbd5e1",
                    borderRadius: "6px",
                  }}
                />
                <Bar dataKey="count" name="Questions" radius={[3, 3, 0, 0]} maxBarSize={44} isAnimationActive={false}>
                  {questionsByStatus.map((entry) => (
                    <Cell
                      key={entry.status}
                      fill={QUESTION_STATUS_COLORS[entry.status] ?? "#1e3a8a"}
                    />
                  ))}
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          </div>
        )}
      </div>

      <div className="rounded-lg border border-slate-200 bg-white p-5">
        <h3 className="text-sm font-bold text-slate-900">
          Item Telemetry Health (CTT)
        </h3>
        <p className="mt-0.5 text-xs text-slate-600">
          Classical Test Theory difficulty &amp; discrimination classification (n = {totalTelemetry}).
        </p>
        {totalTelemetry === 0 ? (
          <div className="mt-4 flex h-48 items-center justify-center rounded-md border border-dashed border-slate-300 bg-slate-50 px-4 text-center text-xs text-slate-600">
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
                <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" horizontal={false} />
                <XAxis
                  type="number"
                  allowDecimals={false}
                  tick={{ fill: "#334155", fontSize: 12 }}
                  axisLine={{ stroke: "#cbd5e1" }}
                  tickLine={false}
                />
                <YAxis
                  type="category"
                  dataKey="label"
                  tick={{ fill: "#334155", fontSize: 11 }}
                  axisLine={{ stroke: "#cbd5e1" }}
                  tickLine={false}
                  width={84}
                />
                <Tooltip
                  cursor={{ fill: "#f1f5f9" }}
                  contentStyle={{
                    fontSize: "12px",
                    borderColor: "#cbd5e1",
                    borderRadius: "6px",
                  }}
                />
                <Bar dataKey="count" name="Items" radius={[0, 3, 3, 0]} maxBarSize={22} isAnimationActive={false}>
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
    <div className="rounded-md border border-slate-300 bg-white px-3 py-2 text-xs shadow-sm">
      <p className="font-mono font-bold text-slate-900">{item.code}</p>
      <p className="text-slate-700">{item.nameEn}</p>
      <dl className="mt-1 space-y-0.5 font-mono tabular-nums text-slate-700">
        <div className="flex justify-between gap-4">
          <dt>Avg Score</dt>
          <dd className="font-bold text-slate-900">{item.avgScorePercent}%</dd>
        </div>
        <div className="flex justify-between gap-4">
          <dt>Fail Rate (&lt;65%)</dt>
          <dd className="font-bold text-red-800">{item.failureRatePercent}%</dd>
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
    <div className="rounded-lg border border-slate-200 bg-white p-5">
      <h3 className="text-sm font-bold text-slate-900">
        Cohort Average Score by Competency (%)
      </h3>
      <p className="mt-0.5 text-xs text-slate-600">
        Lowest-scoring competencies across diagnostics and governed exams (65% pass threshold).
      </p>
      {topItems.length === 0 ? (
        <div className="mt-4 flex h-48 items-center justify-center rounded-md border border-dashed border-slate-300 bg-slate-50 px-4 text-center text-xs text-slate-600">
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
              <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" horizontal={false} />
              <XAxis
                type="number"
                domain={[0, 100]}
                tickFormatter={(v: number) => `${v}%`}
                tick={{ fill: "#334155", fontSize: 11 }}
                axisLine={{ stroke: "#cbd5e1" }}
                tickLine={false}
              />
              <YAxis
                type="category"
                dataKey="code"
                tick={{ fill: "#0f172a", fontSize: 11, fontFamily: "ui-monospace, monospace" }}
                axisLine={{ stroke: "#cbd5e1" }}
                tickLine={false}
                width={82}
              />
              <Tooltip content={<WeakCompTooltip />} cursor={{ fill: "#f1f5f9" }} />
              <ReferenceLine
                x={65}
                stroke="#b91c1c"
                strokeDasharray="4 3"
                label={{
                  value: "65%",
                  position: "top",
                  fill: "#991b1b",
                  fontSize: 10,
                }}
              />
              <Bar dataKey="avgScorePercent" name="Avg Score %" radius={[0, 3, 3, 0]} maxBarSize={22} isAnimationActive={false}>
                {topItems.map((entry) => (
                  <Cell
                    key={entry.code}
                    fill={
                      entry.avgScorePercent < 50
                        ? "#b91c1c"
                        : entry.avgScorePercent < 65
                          ? "#b45309"
                          : "#047857"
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
    <div className="rounded-md border border-slate-300 bg-white px-3 py-2 text-xs shadow-sm">
      <p className="font-mono font-bold text-slate-900">{row.batchCode}</p>
      <p className="text-slate-700">{row.courseTitle}</p>
      <dl className="mt-1 space-y-0.5 font-mono tabular-nums text-slate-700">
        <div className="flex justify-between gap-4">
          <dt>Competency</dt>
          <dd>{row.competencyCode}</dd>
        </div>
        <div className="flex justify-between gap-4">
          <dt className="text-emerald-800">Open Seats</dt>
          <dd className="font-bold">
            {row.openSeats} / {row.seatCapacity}
          </dd>
        </div>
        <div className="flex justify-between gap-4">
          <dt className="text-blue-900">Gap Demand</dt>
          <dd className="font-bold">{row.estimatedDemand}</dd>
        </div>
        <div className="flex justify-between gap-4 border-t border-slate-100 pt-0.5">
          <dt className="text-red-800">Shortfall</dt>
          <dd className="font-bold">{row.shortfall}</dd>
        </div>
      </dl>
    </div>
  );
}

export function TpacCapacityChart({ rows }: { rows: TpacDemandRow[] }) {
  return (
    <div className="rounded-lg border border-slate-200 bg-white p-5">
      <h3 className="text-sm font-bold text-slate-900">
        TPAC Seat Capacity vs. Estimated Gap Demand
      </h3>
      <p className="mt-0.5 text-xs text-slate-600">
        Open batch capacity compared against live role-benchmark gaps per competency.
      </p>
      {rows.length === 0 ? (
        <div className="mt-4 flex h-48 items-center justify-center rounded-md border border-dashed border-slate-300 bg-slate-50 px-4 text-center text-xs text-slate-600">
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
              <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" vertical={false} />
              <XAxis
                dataKey="batchCode"
                tick={{ fill: "#334155", fontSize: 11, fontFamily: "ui-monospace, monospace" }}
                axisLine={{ stroke: "#cbd5e1" }}
                tickLine={false}
              />
              <YAxis
                allowDecimals={false}
                tick={{ fill: "#334155", fontSize: 12 }}
                axisLine={{ stroke: "#cbd5e1" }}
                tickLine={false}
                width={36}
              />
              <Tooltip content={<TpacTooltip />} cursor={{ fill: "#f1f5f9" }} />
              <Legend wrapperStyle={{ fontSize: "12px", color: "#334155" }} />
              <Bar
                dataKey="openSeats"
                name="Open Seats"
                fill="#047857"
                radius={[3, 3, 0, 0]}
                maxBarSize={32}
                isAnimationActive={false}
              />
              <Bar
                dataKey="estimatedDemand"
                name="Gap Demand"
                fill="#b91c1c"
                radius={[3, 3, 0, 0]}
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
