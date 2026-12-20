"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { BookOpen, ChevronRight, ExternalLink, Play, X } from "lucide-react";
import type { Locale } from "@/lib/i18n/messages";

export interface ExplorerLectureRef {
  externalId: string;
  titleEn: string;
  provider: string;
  youtubeVideoId: string;
}

export interface ExplorerEvidenceItem {
  id: string;
  source: string;
  level: number;
  weight: number;
  confidence: number;
  notes: string | null;
  observedAt: string;
  expiresAt: string | null;
  verifiedByEmail: string | null;
}

export interface ExplorerCompetencyRow {
  competencyId: string;
  code: string;
  domain: string;
  nameEn: string;
  nameHi: string;
  descriptionEn: string;
  descriptionHi: string;
  validityMonths: number;
  rubrics: {
    l1: string;
    l2: string;
    l3: string;
    l4: string;
    l5: string;
  };
  targetLevel: number | null;
  effectiveLevel: number | null;
  confidence: number;
  isExpired: boolean;
  isLowConfidence: boolean;
  hasManualOverride: boolean;
  recentEvidence: ExplorerEvidenceItem[];
  lectures: ExplorerLectureRef[];
  studyMaterialCount: number;
}

const DOMAIN_LABELS: Record<string, string> = {
  STATISTICAL: "Statistical",
  TECHNICAL: "Technical",
  DIGITAL_GOVERNANCE: "Digital Governance",
  BEHAVIOURAL_MANAGERIAL: "Behavioural / Managerial",
};

const DOMAIN_ACCENTS: Record<string, string> = {
  STATISTICAL: "border-t-blue-900",
  TECHNICAL: "border-t-indigo-700",
  DIGITAL_GOVERNANCE: "border-t-teal-700",
  BEHAVIOURAL_MANAGERIAL: "border-t-amber-700",
};

function getStatusBadge(row: ExplorerCompetencyRow): { label: string; cls: string } {
  if (row.isExpired) {
    return { label: "EXPIRED", cls: "bg-red-50 text-red-800 border-red-200" };
  }
  if (row.effectiveLevel === null) {
    return { label: "NO EVIDENCE", cls: "bg-slate-100 text-slate-700 border-slate-200" };
  }
  if (row.hasManualOverride) {
    return { label: "OVERRIDE", cls: "bg-indigo-50 text-indigo-800 border-indigo-200" };
  }
  if (row.isLowConfidence) {
    return { label: "LOW CONFIDENCE", cls: "bg-amber-50 text-amber-900 border-amber-200" };
  }
  return { label: "VERIFIED", cls: "bg-emerald-50 text-emerald-900 border-emerald-200" };
}

function formatDateShort(iso: string | null): string {
  if (!iso) return "No expiry";
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return iso;
  return d.toLocaleDateString("en-IN", {
    day: "2-digit",
    month: "short",
    year: "numeric",
  });
}

export function CompetencyExplorer({
  rows,
  locale,
}: {
  rows: ExplorerCompetencyRow[];
  locale: Locale;
}) {
  const [selected, setSelected] = useState<ExplorerCompetencyRow | null>(null);
  const [activeLecture, setActiveLecture] = useState<ExplorerLectureRef | null>(null);

  useEffect(() => {
    if (!selected && !activeLecture) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        if (activeLecture) {
          setActiveLecture(null);
        } else {
          setSelected(null);
        }
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [selected, activeLecture]);

  if (rows.length === 0) {
    return (
      <div className="rounded-md border border-dashed border-slate-300 bg-white px-6 py-10 text-center text-sm text-slate-600">
        No active FRAC competencies found in the ontology.
      </div>
    );
  }

  return (
    <>
      <section aria-label="FRAC Competency Blocks" className="space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="text-sm font-bold text-slate-900">
            Competency Blocks ({rows.length})
          </h2>
          <p className="text-xs text-slate-600">
            Select any block to inspect L1–L5 rubrics, evidence history, lectures, and library resources.
          </p>
        </div>

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {rows.map((row) => {
            const status = getStatusBadge(row);
            const domainLabel = DOMAIN_LABELS[row.domain] ?? row.domain;
            const accent = DOMAIN_ACCENTS[row.domain] ?? "border-t-slate-700";
            const title = locale === "hi" ? row.nameHi : row.nameEn;

            return (
              <button
                key={row.competencyId}
                type="button"
                onClick={() => {
                  setSelected(row);
                  setActiveLecture(null);
                }}
                aria-haspopup="dialog"
                className={`group flex flex-col justify-between rounded-md border-2 border-slate-200 border-t-4 ${accent} bg-white p-4 text-left shadow-xs transition-all hover:-translate-y-0.5 hover:border-blue-800 hover:shadow-sm focus:outline-none focus:ring-2 focus:ring-blue-900 focus:ring-offset-1`}
              >
                <div className="space-y-3">
                  {/* Combined Competency Code + Domain header block */}
                  <div className="flex items-start justify-between gap-2">
                    <div className="rounded border border-slate-200 bg-slate-50 px-2.5 py-1.5">
                      <p className="font-mono text-xs font-bold text-slate-900">
                        {row.code}
                      </p>
                      <p className="text-[11px] font-medium text-slate-600">
                        {domainLabel}
                      </p>
                    </div>
                    <span
                      className={`inline-flex shrink-0 rounded border px-2 py-0.5 text-[10px] font-bold uppercase tracking-wide ${status.cls}`}
                    >
                      {status.label}
                    </span>
                  </div>

                  <div>
                    <h3 className="text-sm font-bold text-slate-900 group-hover:text-blue-950">
                      {title}
                    </h3>
                    <p className="mt-1 line-clamp-2 text-xs text-slate-600">
                      {locale === "hi" ? row.descriptionHi : row.descriptionEn}
                    </p>
                  </div>
                </div>

                <div className="mt-4 space-y-3 border-t border-slate-100 pt-3">
                  <div className="flex items-center justify-between gap-2 font-mono text-xs tabular-nums">
                    <div className="flex items-center gap-3">
                      <span className="text-slate-600">
                        Eff:{" "}
                        <strong className="text-slate-900">
                          {row.effectiveLevel !== null ? `L${row.effectiveLevel}` : "—"}
                        </strong>
                      </span>
                      <span className="text-slate-600">
                        Tgt:{" "}
                        <strong className="text-slate-900">
                          {row.targetLevel !== null ? `L${row.targetLevel}` : "—"}
                        </strong>
                      </span>
                    </div>
                    <span className="text-slate-600">
                      {Math.round(row.confidence * 100)}% conf
                    </span>
                  </div>

                  <div className="flex items-center justify-between text-[11px] font-semibold text-blue-900">
                    <span className="text-slate-600">
                      {row.lectures.length} lecture{row.lectures.length === 1 ? "" : "s"} ·{" "}
                      {row.studyMaterialCount} resource{row.studyMaterialCount === 1 ? "" : "s"}
                    </span>
                    <span className="inline-flex items-center gap-0.5 group-hover:underline">
                      Details <ChevronRight className="h-3.5 w-3.5" aria-hidden="true" />
                    </span>
                  </div>
                </div>
              </button>
            );
          })}
        </div>
      </section>

      {/* Detail Drawer */}
      {selected && (
        <div
          className="fixed inset-0 z-40 flex justify-end bg-slate-950/50"
          role="presentation"
          onClick={(e) => {
            if (e.target === e.currentTarget) {
              setSelected(null);
              setActiveLecture(null);
            }
          }}
        >
          <div
            role="dialog"
            aria-modal="true"
            aria-label={`${selected.code} competency details`}
            className="flex h-full w-full max-w-2xl flex-col bg-white shadow-2xl"
          >
            {/* Header */}
            <div className="flex items-start justify-between gap-4 border-b border-slate-200 bg-slate-50 px-5 py-4">
              <div className="space-y-1.5">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="rounded border border-slate-300 bg-white px-2 py-0.5 font-mono text-xs font-bold text-slate-900">
                    {selected.code} · {DOMAIN_LABELS[selected.domain] ?? selected.domain}
                  </span>
                  <span
                    className={`inline-flex rounded border px-2 py-0.5 text-[10px] font-bold uppercase tracking-wide ${getStatusBadge(selected).cls}`}
                  >
                    {getStatusBadge(selected).label}
                  </span>
                </div>
                <h2 className="text-lg font-bold text-slate-900">
                  {locale === "hi" ? selected.nameHi : selected.nameEn}
                </h2>
                <p className="text-xs text-slate-600">
                  {locale === "hi" ? selected.descriptionHi : selected.descriptionEn}
                </p>
              </div>
              <button
                type="button"
                onClick={() => {
                  setSelected(null);
                  setActiveLecture(null);
                }}
                aria-label="Close competency details"
                className="rounded border border-slate-300 bg-white p-1.5 text-slate-700 hover:bg-slate-100"
              >
                <X className="h-4 w-4" aria-hidden="true" />
              </button>
            </div>

            {/* Scrollable Body */}
            <div className="flex-1 space-y-6 overflow-y-auto p-5">
              {/* Metrics Strip */}
              <dl className="grid grid-cols-2 gap-3 sm:grid-cols-4">
                <div className="rounded border border-slate-200 bg-slate-50 p-3">
                  <dt className="text-[10px] font-semibold uppercase tracking-wide text-slate-500">
                    Effective
                  </dt>
                  <dd className="mt-1 font-mono text-lg font-bold text-slate-900">
                    {selected.effectiveLevel !== null ? `L${selected.effectiveLevel}` : "—"}
                  </dd>
                </div>
                <div className="rounded border border-slate-200 bg-slate-50 p-3">
                  <dt className="text-[10px] font-semibold uppercase tracking-wide text-slate-500">
                    Target
                  </dt>
                  <dd className="mt-1 font-mono text-lg font-bold text-slate-900">
                    {selected.targetLevel !== null ? `L${selected.targetLevel}` : "—"}
                  </dd>
                </div>
                <div className="rounded border border-slate-200 bg-slate-50 p-3">
                  <dt className="text-[10px] font-semibold uppercase tracking-wide text-slate-500">
                    Confidence
                  </dt>
                  <dd className="mt-1 font-mono text-lg font-bold text-slate-900">
                    {Math.round(selected.confidence * 100)}%
                  </dd>
                </div>
                <div className="rounded border border-slate-200 bg-slate-50 p-3">
                  <dt className="text-[10px] font-semibold uppercase tracking-wide text-slate-500">
                    Validity Window
                  </dt>
                  <dd className="mt-1 font-mono text-lg font-bold text-slate-900">
                    {selected.validityMonths} mo
                  </dd>
                </div>
              </dl>

              {/* Mapped Real Lectures & Resources Redirect */}
              <section className="space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <h3 className="text-sm font-bold text-slate-900">
                    Mapped Lectures &amp; Study Materials
                  </h3>
                  <Link
                    href={`/catalog?competency=${encodeURIComponent(selected.code)}&tab=materials`}
                    className="inline-flex items-center gap-1.5 rounded bg-blue-900 px-3 py-1.5 text-xs font-semibold text-white hover:bg-blue-950"
                  >
                    <BookOpen className="h-3.5 w-3.5" aria-hidden="true" />
                    Resources ({selected.studyMaterialCount})
                  </Link>
                </div>

                {selected.lectures.length === 0 ? (
                  <p className="rounded border border-dashed border-slate-300 bg-slate-50 px-3 py-3 text-xs text-slate-600">
                    No video lectures mapped to {selected.code} yet. Use the Resources button to browse study materials in the Library.
                  </p>
                ) : (
                  <ul className="space-y-2">
                    {selected.lectures.map((lec) => (
                      <li
                        key={lec.externalId}
                        className="flex flex-wrap items-center justify-between gap-3 rounded-md border border-slate-200 bg-slate-50 p-3"
                      >
                        <div className="min-w-0 flex-1">
                          <p className="font-mono text-[10px] font-semibold text-slate-500">
                            {lec.externalId} · {lec.provider}
                          </p>
                          <p className="mt-0.5 text-xs font-bold text-slate-900">
                            {lec.titleEn}
                          </p>
                        </div>
                        <div className="flex flex-wrap items-center gap-2">
                          <button
                            type="button"
                            onClick={() => setActiveLecture(lec)}
                            className="inline-flex items-center gap-1 rounded border border-blue-900 bg-white px-2.5 py-1.5 text-xs font-semibold text-blue-900 hover:bg-blue-50"
                          >
                            <Play className="h-3 w-3" aria-hidden="true" />
                            Watch Lecture
                          </button>
                          <a
                            href={`https://www.youtube.com/watch?v=${lec.youtubeVideoId}`}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="inline-flex items-center gap-1 rounded border border-slate-300 bg-white px-2.5 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-100"
                          >
                            Open on YouTube
                            <ExternalLink className="h-3 w-3" aria-hidden="true" />
                          </a>
                          <Link
                            href={`/catalog?competency=${encodeURIComponent(selected.code)}&tab=materials`}
                            className="inline-flex items-center gap-1 rounded bg-slate-900 px-2.5 py-1.5 text-xs font-semibold text-white hover:bg-slate-800"
                          >
                            Resources
                          </Link>
                        </div>
                      </li>
                    ))}
                  </ul>
                )}
              </section>

              {/* L1–L5 Rubrics */}
              <section className="space-y-2.5">
                <h3 className="text-sm font-bold text-slate-900">
                  L1–L5 Proficiency Rubrics
                </h3>
                <ol className="space-y-2">
                  {(
                    [
                      ["L1", selected.rubrics.l1, 1],
                      ["L2", selected.rubrics.l2, 2],
                      ["L3", selected.rubrics.l3, 3],
                      ["L4", selected.rubrics.l4, 4],
                      ["L5", selected.rubrics.l5, 5],
                    ] as const
                  ).map(([label, text, levelNum]) => {
                    const isEffective = selected.effectiveLevel === levelNum;
                    const isTarget = selected.targetLevel === levelNum;
                    return (
                      <li
                        key={label}
                        className={`rounded border p-3 text-xs ${
                          isEffective
                            ? "border-emerald-300 bg-emerald-50"
                            : isTarget
                              ? "border-blue-300 bg-blue-50"
                              : "border-slate-200 bg-white"
                        }`}
                      >
                        <div className="mb-1 flex items-center gap-2">
                          <span className="font-mono font-bold text-slate-900">
                            {label}
                          </span>
                          {isEffective && (
                            <span className="rounded bg-emerald-800 px-1.5 py-0.5 text-[10px] font-semibold text-white">
                              Current Effective
                            </span>
                          )}
                          {isTarget && (
                            <span className="rounded bg-blue-900 px-1.5 py-0.5 text-[10px] font-semibold text-white">
                              Role Target
                            </span>
                          )}
                        </div>
                        <p className="text-slate-700">{text}</p>
                      </li>
                    );
                  })}
                </ol>
              </section>

              {/* Evidence Ledger Timeline */}
              <section className="space-y-2.5">
                <h3 className="text-sm font-bold text-slate-900">
                  Evidence Ledger Timeline ({selected.recentEvidence.length})
                </h3>
                {selected.recentEvidence.length === 0 ? (
                  <p className="rounded border border-dashed border-slate-300 bg-slate-50 px-3 py-4 text-xs text-slate-600">
                    No evidence entries recorded for this competency yet.
                  </p>
                ) : (
                  <ol className="space-y-2 border-l-2 border-slate-200 pl-4">
                    {selected.recentEvidence.map((ev) => (
                      <li
                        key={ev.id}
                        className="relative rounded border border-slate-200 bg-slate-50 p-3 text-xs"
                      >
                        <span
                          className="absolute -left-[21px] top-4 h-2.5 w-2.5 rounded-full border-2 border-white bg-blue-900"
                          aria-hidden="true"
                        />
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <span className="font-mono font-bold text-slate-900">
                            {ev.source} · L{ev.level}
                          </span>
                          <span className="font-mono text-[11px] tabular-nums text-slate-600">
                            w={ev.weight} · {Math.round(ev.confidence * 100)}% conf
                          </span>
                        </div>
                        <p className="mt-1 text-[11px] text-slate-600">
                          Observed: <strong>{formatDateShort(ev.observedAt)}</strong> ·
                          Expires: <strong>{formatDateShort(ev.expiresAt)}</strong>
                          {ev.verifiedByEmail ? ` · By: ${ev.verifiedByEmail}` : ""}
                        </p>
                        {ev.notes && (
                          <p className="mt-1 text-[11px] text-slate-700">{ev.notes}</p>
                        )}
                      </li>
                    ))}
                  </ol>
                )}
              </section>
            </div>
          </div>
        </div>
      )}

      {/* Inline YouTube Lecture Modal */}
      {activeLecture && selected && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label={activeLecture.titleEn}
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/75 p-4"
          onClick={(e) => {
            if (e.target === e.currentTarget) {
              setActiveLecture(null);
            }
          }}
        >
          <div className="w-full max-w-3xl space-y-3 rounded-lg bg-white p-4 shadow-2xl">
            <div className="flex items-start justify-between gap-4">
              <div>
                <p className="font-mono text-[11px] font-semibold text-blue-900">
                  {selected.code} · {activeLecture.externalId}
                </p>
                <h3 className="text-base font-bold text-slate-900">
                  {activeLecture.titleEn}
                </h3>
                <p className="text-xs text-slate-600">{activeLecture.provider}</p>
              </div>
              <button
                type="button"
                onClick={() => setActiveLecture(null)}
                className="rounded border border-slate-300 px-2.5 py-1 text-xs font-semibold text-slate-800 hover:bg-slate-100"
              >
                Close
              </button>
            </div>
            <div className="aspect-video w-full overflow-hidden rounded bg-slate-900">
              <iframe
                src={`https://www.youtube-nocookie.com/embed/${activeLecture.youtubeVideoId}`}
                title={activeLecture.titleEn}
                allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
                allowFullScreen
                className="h-full w-full"
              />
            </div>
            <div className="flex flex-wrap items-center justify-between gap-2">
              <Link
                href={`/catalog?competency=${encodeURIComponent(selected.code)}&tab=materials`}
                className="inline-flex items-center gap-1.5 rounded bg-blue-900 px-3 py-1.5 text-xs font-semibold text-white hover:bg-blue-950"
              >
                <BookOpen className="h-3.5 w-3.5" aria-hidden="true" />
                Resources in Library
              </Link>
              <a
                href={`https://www.youtube.com/watch?v=${activeLecture.youtubeVideoId}`}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1 rounded border border-slate-300 bg-white px-3 py-1.5 text-xs font-semibold text-slate-800 hover:bg-slate-100"
              >
                Open on YouTube
                <ExternalLink className="h-3 w-3" aria-hidden="true" />
              </a>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
