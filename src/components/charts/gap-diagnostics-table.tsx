"use client";

import { useState } from "react";
import Link from "next/link";
import type { GapItem, GapPriority } from "@/modules/competency/gap-domain";
import type { BenchmarkKind } from "@/modules/competency/domain";
import type { Locale } from "@/lib/i18n/messages";
import { LENS_LABELS, PRIORITY_BADGE_STYLES, formatDomainShort } from "./chart-labels";

interface GapDiagnosticsTableProps {
  items: GapItem[];
  locale: Locale;
  canTakeDiagnostic: boolean;
  subjectDesignation: string;
  subjectCadre: string;
}

const PRIORITY_FILTERS: readonly ("ALL" | GapPriority)[] = [
  "ALL",
  "CRITICAL",
  "HIGH",
  "MEDIUM",
  "LOW",
  "MET",
] as const;

const LENS_FILTERS: readonly ("ALL" | BenchmarkKind)[] = [
  "ALL",
  "CURRENT_ROLE",
  "DIVISIONAL_MANDATE",
  "CAREER_PROGRESSION",
] as const;

export function GapDiagnosticsTable({
  items,
  locale,
  canTakeDiagnostic,
  subjectDesignation,
  subjectCadre,
}: GapDiagnosticsTableProps) {
  const [priorityFilter, setPriorityFilter] = useState<"ALL" | GapPriority>("ALL");
  const [lensFilter, setLensFilter] = useState<"ALL" | BenchmarkKind>("ALL");

  const filtered = items.filter((item) => {
    if (priorityFilter !== "ALL" && item.priority !== priorityFilter) return false;
    if (lensFilter !== "ALL" && item.kind !== lensFilter) return false;
    return true;
  });

  return (
    <div className="rounded-lg border border-slate-200 bg-white">
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 px-4 py-3">
        <div>
          <h3 className="text-sm font-bold text-slate-900">
            Benchmark Gap &amp; Diagnostic Register
          </h3>
          <p className="text-xs text-slate-600 tabular-nums">
            Showing {filtered.length} of {items.length} benchmark
            {items.length === 1 ? "" : "s"}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <div className="flex flex-wrap items-center gap-1" role="group" aria-label="Filter by lens">
            <span className="mr-1 text-[11px] font-semibold uppercase tracking-wide text-slate-600">
              Lens:
            </span>
            {LENS_FILTERS.map((lens) => (
              <button
                key={lens}
                type="button"
                aria-pressed={lensFilter === lens}
                onClick={() => setLensFilter(lens)}
                className={`rounded px-2 py-1 text-[11px] font-semibold transition-colors ${
                  lensFilter === lens
                    ? "bg-blue-900 text-white"
                    : "border border-slate-200 bg-slate-50 text-slate-700 hover:bg-slate-200"
                }`}
              >
                {lens === "ALL" ? "All" : (LENS_LABELS[lens]?.short ?? lens)}
              </button>
            ))}
          </div>

          <div className="flex flex-wrap items-center gap-1" role="group" aria-label="Filter by priority">
            <span className="mr-1 text-[11px] font-semibold uppercase tracking-wide text-slate-600">
              Priority:
            </span>
            {PRIORITY_FILTERS.map((priority) => (
              <button
                key={priority}
                type="button"
                aria-pressed={priorityFilter === priority}
                onClick={() => setPriorityFilter(priority)}
                className={`rounded px-2 py-1 text-[11px] font-semibold transition-colors ${
                  priorityFilter === priority
                    ? "bg-slate-900 text-white"
                    : "border border-slate-200 bg-slate-50 text-slate-700 hover:bg-slate-200"
                }`}
              >
                {priority === "ALL" ? "All" : priority}
              </button>
            ))}
          </div>
        </div>
      </div>

      <div className="overflow-x-auto">
        <table className="min-w-full divide-y divide-slate-200 text-left text-sm">
          <thead className="bg-slate-50 text-[11px] font-semibold uppercase tracking-wide text-slate-600">
            <tr>
              <th scope="col" className="px-4 py-2.5">Priority</th>
              <th scope="col" className="px-4 py-2.5">Competency</th>
              <th scope="col" className="px-4 py-2.5">Domain</th>
              <th scope="col" className="px-4 py-2.5">Lens</th>
              <th scope="col" className="px-4 py-2.5 text-right">Effective</th>
              <th scope="col" className="px-4 py-2.5 text-right">Target</th>
              <th scope="col" className="px-4 py-2.5 text-right">Gap</th>
              <th scope="col" className="px-4 py-2.5">Diagnostic</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {items.length === 0 ? (
              <tr>
                <td colSpan={8} className="px-4 py-8 text-center text-xs text-slate-600">
                  No role benchmarks configured for {subjectDesignation} ({subjectCadre}).
                </td>
              </tr>
            ) : filtered.length === 0 ? (
              <tr>
                <td colSpan={8} className="px-4 py-8 text-center text-xs text-slate-600">
                  No benchmarks match the selected filters.{" "}
                  <button
                    type="button"
                    onClick={() => {
                      setLensFilter("ALL");
                      setPriorityFilter("ALL");
                    }}
                    className="font-semibold text-blue-900 underline"
                  >
                    Clear filters
                  </button>
                </td>
              </tr>
            ) : (
              filtered.map((item) => (
                <tr key={item.benchmarkId} className="hover:bg-slate-50">
                  <td className="whitespace-nowrap px-4 py-2.5">
                    <span
                      className={`inline-flex rounded border px-2 py-0.5 text-[11px] font-semibold ${PRIORITY_BADGE_STYLES[item.priority]}`}
                    >
                      {item.priority}
                    </span>
                  </td>
                  <td className="px-4 py-2.5">
                    <p className="text-xs font-semibold text-slate-900">
                      <span className="mr-1.5 font-mono text-slate-600">
                        {item.competencyCode}
                      </span>
                      {locale === "hi" ? item.competencyNameHi : item.competencyNameEn}
                    </p>
                    {item.diagnosticReason && (
                      <p className="mt-0.5 text-[11px] text-amber-900">{item.diagnosticReason}</p>
                    )}
                  </td>
                  <td className="whitespace-nowrap px-4 py-2.5 text-xs text-slate-700">
                    {formatDomainShort(item.domain)}
                  </td>
                  <td className="whitespace-nowrap px-4 py-2.5 text-xs text-slate-700">
                    {LENS_LABELS[item.kind]?.full ?? item.kind}
                  </td>
                  <td className="whitespace-nowrap px-4 py-2.5 text-right font-mono text-xs tabular-nums text-slate-800">
                    {item.effectiveLevel !== null ? `L${item.effectiveLevel}` : "—"} (
                    {Math.round(item.confidence * 100)}%)
                  </td>
                  <td className="whitespace-nowrap px-4 py-2.5 text-right font-mono text-xs font-semibold tabular-nums text-slate-900">
                    L{item.targetLevel}
                  </td>
                  <td
                    className={`whitespace-nowrap px-4 py-2.5 text-right font-mono text-xs font-bold tabular-nums ${
                      item.gapLevels > 0 ? "text-red-800" : "text-emerald-800"
                    }`}
                  >
                    {item.gapLevels > 0 ? `-${item.gapLevels}` : "0"}
                  </td>
                  <td className="whitespace-nowrap px-4 py-2.5">
                    {canTakeDiagnostic ? (
                      <Link
                        href={`/diagnostics/${encodeURIComponent(item.competencyCode)}`}
                        className={`inline-flex rounded px-2.5 py-1 text-xs font-semibold ${
                          item.needsDiagnostic
                            ? "bg-blue-900 text-white hover:bg-blue-950"
                            : "border border-slate-300 bg-white text-slate-700 hover:bg-slate-100"
                        }`}
                      >
                        {item.needsDiagnostic ? "Take Diagnostic" : "Re-verify"}
                      </Link>
                    ) : (
                      <span className="text-xs text-slate-600">
                        {item.needsDiagnostic ? "Recommended" : "Verified"}
                      </span>
                    )}
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}
