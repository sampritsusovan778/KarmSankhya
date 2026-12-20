"use client";

import { useState } from "react";
import Link from "next/link";
import type { GapItem, GapPriority } from "@/modules/competency/gap-domain";
import type { Locale } from "@/lib/i18n/messages";
import { PRIORITY_BADGE_STYLES } from "./chart-labels";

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

export function GapDiagnosticsTable({
  items,
  locale,
  canTakeDiagnostic,
  subjectDesignation,
  subjectCadre,
}: GapDiagnosticsTableProps) {
  const [priorityFilter, setPriorityFilter] = useState<"ALL" | GapPriority>("ALL");

  const filtered = items.filter((item) => {
    if (priorityFilter !== "ALL" && item.priority !== priorityFilter) return false;
    return true;
  });

  return (
    <div className="overflow-hidden rounded-2xl border border-[#D7DCE2] bg-white">
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#E2E6EC] px-5 py-3.5">
        <div>
          <h3 className="font-serif text-lg font-normal text-[#0F1115]">
            Benchmark Gap &amp; Diagnostic Register
          </h3>
          <p className="font-mono text-[11px] tabular-nums text-[#646B75]">
            Showing {filtered.length} of {items.length} benchmark
            {items.length === 1 ? "" : "s"}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-1" role="group" aria-label="Filter by priority">
          <span className="mr-1 font-mono text-[10px] font-semibold uppercase tracking-wider text-[#646B75]">
            Priority:
          </span>
          {PRIORITY_FILTERS.map((priority) => (
            <button
              key={priority}
              type="button"
              aria-pressed={priorityFilter === priority}
              onClick={() => setPriorityFilter(priority)}
              className={`cursor-pointer rounded-full px-2.5 py-1 font-mono text-[10px] font-semibold transition-colors ${
                priorityFilter === priority
                  ? "bg-[#0F1115] text-white"
                  : "border border-[#D7DCE2] bg-[#F7F8FA] text-[#2A2E35] hover:border-[#0F1115]"
              }`}
            >
              {priority === "ALL" ? "All" : priority}
            </button>
          ))}
        </div>
      </div>

      <div className="overflow-x-auto">
        <table className="min-w-full divide-y divide-[#E2E6EC] text-left text-sm">
          <thead className="bg-[#F7F8FA] font-mono text-[10px] font-semibold uppercase tracking-wider text-[#646B75]">
            <tr>
              <th scope="col" className="px-5 py-3">Priority</th>
              <th scope="col" className="px-5 py-3">Competency</th>
              <th scope="col" className="px-5 py-3 text-right">Target</th>
              <th scope="col" className="px-5 py-3 text-right">Gap</th>
              <th scope="col" className="px-5 py-3">Action / Diagnostic</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-[#EEF0F2]">
            {items.length === 0 ? (
              <tr>
                <td colSpan={5} className="px-5 py-10 text-center text-xs text-[#646B75]">
                  No role benchmarks configured for {subjectDesignation} ({subjectCadre}).
                </td>
              </tr>
            ) : filtered.length === 0 ? (
              <tr>
                <td colSpan={5} className="px-5 py-10 text-center text-xs text-[#646B75]">
                  No benchmarks match the selected filters.{" "}
                  <button
                    type="button"
                    onClick={() => setPriorityFilter("ALL")}
                    className="cursor-pointer font-semibold text-[#FF5A1F] underline"
                  >
                    Clear filters
                  </button>
                </td>
              </tr>
            ) : (
              filtered.map((item) => (
                <tr key={item.benchmarkId} className="transition-colors hover:bg-[#F7F8FA]">
                  <td className="whitespace-nowrap px-5 py-3">
                    <span
                      className={`inline-flex rounded-full border px-2.5 py-0.5 font-mono text-[10px] font-semibold ${PRIORITY_BADGE_STYLES[item.priority]}`}
                    >
                      {item.priority}
                    </span>
                  </td>
                  <td className="px-5 py-3">
                    <p className="text-xs font-semibold text-[#0F1115]">
                      <span className="mr-1.5 font-mono text-[#646B75]">
                        {item.competencyCode}
                      </span>
                      {locale === "hi" ? item.competencyNameHi : item.competencyNameEn}
                    </p>
                    {item.diagnosticReason && (
                      <p className="mt-0.5 text-[11px] text-[#B45309]">{item.diagnosticReason}</p>
                    )}
                  </td>
                  <td className="whitespace-nowrap px-5 py-3 text-right font-mono text-xs font-semibold tabular-nums text-[#0F1115]">
                    L{item.targetLevel}
                  </td>
                  <td
                    className={`whitespace-nowrap px-5 py-3 text-right font-mono text-xs font-bold tabular-nums ${
                      item.gapLevels > 0 ? "text-[#B91C1C]" : "text-[#047857]"
                    }`}
                  >
                    {item.gapLevels > 0 ? `-${item.gapLevels}` : "0"}
                  </td>
                  <td className="whitespace-nowrap px-5 py-3">
                    {canTakeDiagnostic ? (
                      <Link
                        href={`/diagnostics/${encodeURIComponent(item.competencyCode)}`}
                        className={`inline-flex rounded-full px-3 py-1 text-xs font-semibold transition-colors ${
                          item.needsDiagnostic
                            ? "bg-[#FF5A1F] text-white hover:bg-[#E54B12]"
                            : "border border-[#D7DCE2] bg-white text-[#0F1115] hover:border-[#0F1115]"
                        }`}
                      >
                        {item.needsDiagnostic ? "Take Diagnostic" : "Re-verify"}
                      </Link>
                    ) : (
                      <span className="font-mono text-[11px] text-[#646B75]">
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
