"use client";

import {
  Cell,
  Legend,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
} from "recharts";

interface CompetencyStatusPieProps {
  activeVerifiedCount: number;
  lowConfidenceCount: number;
  expiredCount: number;
  totalCompetencies: number;
}

interface StatusSlice {
  key: string;
  name: string;
  value: number;
  color: string;
  textClass: string;
  bgClass: string;
  borderClass: string;
}

function StatusTooltip({
  active,
  payload,
}: {
  active?: boolean;
  payload?: ReadonlyArray<{ payload?: StatusSlice }>;
}) {
  if (!active || !payload || payload.length === 0) return null;
  const slice = payload[0]?.payload;
  if (!slice) return null;

  return (
    <div className="rounded-md border border-slate-300 bg-white px-3 py-2 text-xs shadow-sm">
      <p className="font-semibold text-slate-900">{slice.name}</p>
      <p className="mt-0.5 font-mono font-bold tabular-nums text-slate-800">
        {slice.value} {slice.value === 1 ? "skill" : "skills"}
      </p>
    </div>
  );
}

export function CompetencyStatusPie({
  activeVerifiedCount,
  lowConfidenceCount,
  expiredCount,
  totalCompetencies,
}: CompetencyStatusPieProps) {
  const slices: StatusSlice[] = [
    {
      key: "active",
      name: "Active Verified Skills",
      value: activeVerifiedCount,
      color: "#047857",
      textClass: "text-emerald-800",
      bgClass: "bg-emerald-50",
      borderClass: "border-emerald-200",
    },
    {
      key: "lowConfidence",
      name: "Low-Confidence Targets",
      value: lowConfidenceCount,
      color: "#d97706",
      textClass: "text-amber-800",
      bgClass: "bg-amber-50",
      borderClass: "border-amber-200",
    },
    {
      key: "expired",
      name: "Expired Evidence Entries",
      value: expiredCount,
      color: "#b91c1c",
      textClass: "text-red-800",
      bgClass: "bg-red-50",
      borderClass: "border-red-200",
    },
  ];

  const nonZeroSlices = slices.filter((s) => s.value > 0);
  const totalStatusCount = activeVerifiedCount + lowConfidenceCount + expiredCount;

  return (
    <section
      aria-label="Competency verification status summary"
      className="rounded-lg border border-slate-200 bg-white p-5"
    >
      <div className="grid grid-cols-1 items-center gap-6 md:grid-cols-12">
        <div className="md:col-span-5">
          <h2 className="text-sm font-bold text-slate-900">
            Competency Status Distribution
          </h2>
          <p className="mt-0.5 text-xs text-slate-600">
            Snapshot across {totalCompetencies} active FRAC{" "}
            {totalCompetencies === 1 ? "competency" : "competencies"} in the ledger.
          </p>

          {totalStatusCount === 0 ? (
            <div className="mt-4 flex h-[210px] items-center justify-center rounded-md border border-dashed border-slate-300 bg-slate-50 px-4 text-center text-xs text-slate-600">
              No verified, low-confidence, or expired competency entries recorded yet.
            </div>
          ) : (
            <div className="mt-2 h-[220px] w-full">
              <ResponsiveContainer width="100%" height="100%">
                <PieChart>
                  <Pie
                    data={nonZeroSlices}
                    dataKey="value"
                    nameKey="name"
                    cx="50%"
                    cy="48%"
                    innerRadius={52}
                    outerRadius={80}
                    paddingAngle={nonZeroSlices.length > 1 ? 2 : 0}
                    isAnimationActive={false}
                  >
                    {nonZeroSlices.map((entry) => (
                      <Cell key={entry.key} fill={entry.color} stroke="#ffffff" strokeWidth={2} />
                    ))}
                  </Pie>
                  <Tooltip content={<StatusTooltip />} />
                  <Legend wrapperStyle={{ fontSize: "11px", color: "#334155" }} />
                </PieChart>
              </ResponsiveContainer>
            </div>
          )}
        </div>

        <dl className="grid grid-cols-1 gap-3 sm:grid-cols-3 md:col-span-7 md:grid-cols-1 lg:grid-cols-3">
          {slices.map((slice) => {
            const pct =
              totalStatusCount > 0
                ? Math.round((slice.value / totalStatusCount) * 100)
                : 0;
            return (
              <div
                key={slice.key}
                className={`rounded-md border p-4 ${slice.bgClass} ${slice.borderClass}`}
              >
                <dt className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wide text-slate-700">
                  <span
                    className="inline-block h-2.5 w-2.5 shrink-0 rounded-sm"
                    style={{ backgroundColor: slice.color }}
                    aria-hidden="true"
                  />
                  <span>{slice.name}</span>
                </dt>
                <dd className={`mt-2 font-mono text-2xl font-bold tabular-nums ${slice.textClass}`}>
                  {slice.key === "active"
                    ? `${slice.value} / ${totalCompetencies}`
                    : slice.value}
                </dd>
                <p className="mt-1 font-mono text-[11px] tabular-nums text-slate-600">
                  {pct}% of status signals
                </p>
              </div>
            );
          })}
        </dl>
      </div>
    </section>
  );
}
