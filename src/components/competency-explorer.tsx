"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { BookOpen, ChevronRight, ExternalLink, Play, X } from "lucide-react";
import { MESSAGES, type Locale } from "@/lib/i18n/messages";

export interface ExplorerLectureRef {
  id: string;
  titleEn: string;
  titleHi: string;
  youtubeVideoId: string | null;
  resourceUrl: string | null;
  durationHours: number;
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

interface ActiveVideoState {
  competencyCode: string;
  title: string;
  videoId: string;
  externalUrl: string;
}

const DOMAIN_LABELS: Record<string, string> = {
  STATISTICAL: "Statistical",
  TECHNICAL: "Technical",
  DIGITAL_GOVERNANCE: "Digital Governance",
  BEHAVIOURAL_MANAGERIAL: "Behavioural / Managerial",
};

const DOMAIN_ACCENTS: Record<string, string> = {
  STATISTICAL: "border-t-[#0F1115]",
  TECHNICAL: "border-t-[#FF5A1F]",
  DIGITAL_GOVERNANCE: "border-t-[#047857]",
  BEHAVIOURAL_MANAGERIAL: "border-t-[#B45309]",
};

function getStatusBadge(row: ExplorerCompetencyRow): { label: string; cls: string } {
  if (row.isExpired) {
    return { label: "EXPIRED", cls: "bg-red-50 text-[#B91C1C] border-red-200" };
  }
  if (row.effectiveLevel === null) {
    return { label: "NO EVIDENCE", cls: "bg-[#F7F8FA] text-[#646B75] border-[#D7DCE2]" };
  }
  if (row.hasManualOverride) {
    return { label: "OVERRIDE", cls: "bg-[#FFE1D3] text-[#B8380B] border-[#FF5A1F]/40" };
  }
  if (row.isLowConfidence) {
    return { label: "LOW CONFIDENCE", cls: "bg-amber-50 text-[#B45309] border-amber-200" };
  }
  return { label: "VERIFIED", cls: "bg-emerald-50 text-[#047857] border-emerald-200" };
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

function extractYouTubeVideoId(
  youtubeVideoId: string | null,
  resourceUrl: string | null
): string | null {
  const direct = youtubeVideoId?.trim();
  if (direct && /^[A-Za-z0-9_-]{6,}$/.test(direct)) {
    return direct;
  }
  if (!resourceUrl) return null;

  try {
    const parsed = new URL(resourceUrl);
    const host = parsed.hostname.replace(/^www\./, "").toLowerCase();

    if (host === "youtu.be") {
      const seg = parsed.pathname.split("/").filter(Boolean)[0];
      return seg && /^[A-Za-z0-9_-]{6,}$/.test(seg) ? seg : null;
    }

    if (host === "youtube.com" || host === "m.youtube.com" || host === "youtube-nocookie.com") {
      const vParam = parsed.searchParams.get("v")?.trim();
      if (vParam && /^[A-Za-z0-9_-]{6,}$/.test(vParam)) {
        return vParam;
      }
      if (parsed.searchParams.get("list")) {
        return null;
      }
      const parts = parsed.pathname.split("/").filter(Boolean);
      const embedIdx = parts.findIndex((p) => p === "embed" || p === "shorts");
      const candidate = embedIdx >= 0 ? parts[embedIdx + 1] : undefined;
      if (candidate && /^[A-Za-z0-9_-]{6,}$/.test(candidate)) {
        return candidate;
      }
    }
  } catch {
    return null;
  }
  return null;
}

export function CompetencyExplorer({
  rows,
  locale,
}: {
  rows: ExplorerCompetencyRow[];
  locale: Locale;
}) {
  const [selected, setSelected] = useState<ExplorerCompetencyRow | null>(null);
  const [activeVideo, setActiveVideo] = useState<ActiveVideoState | null>(null);
  const timelineHeading = MESSAGES[locale].timelineHeading;

  useEffect(() => {
    if (!selected && !activeVideo) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        if (activeVideo) {
          setActiveVideo(null);
        } else {
          setSelected(null);
        }
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [selected, activeVideo]);

  const handleOpenLecture = (competencyCode: string, lec: ExplorerLectureRef) => {
    const title = locale === "hi" ? lec.titleHi : lec.titleEn;
    const videoId = extractYouTubeVideoId(lec.youtubeVideoId, lec.resourceUrl);
    if (videoId) {
      setActiveVideo({
        competencyCode,
        title,
        videoId,
        externalUrl: lec.resourceUrl ?? `https://www.youtube.com/watch?v=${videoId}`,
      });
      return;
    }
    if (lec.resourceUrl) {
      window.open(lec.resourceUrl, "_blank", "noopener,noreferrer");
    }
  };

  if (rows.length === 0) {
    return (
      <div className="rounded-2xl border border-dashed border-[#D7DCE2] bg-white px-6 py-10 text-center text-sm text-[#646B75]">
        No active FRAC competencies found in the ontology.
      </div>
    );
  }

  return (
    <>
      <section aria-label="FRAC Competency Blocks" className="space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="font-serif text-xl font-normal text-[#0F1115]">
            Competency Blocks ({rows.length})
          </h2>
          <p className="font-mono text-[11px] text-[#646B75]">
            Select any block to inspect mapped lectures, library resources, and history.
          </p>
        </div>

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {rows.map((row) => {
            const status = getStatusBadge(row);
            const domainLabel = DOMAIN_LABELS[row.domain] ?? row.domain;
            const accent = DOMAIN_ACCENTS[row.domain] ?? "border-t-[#0F1115]";
            const title = locale === "hi" ? row.nameHi : row.nameEn;
            const eff = row.effectiveLevel ?? 0;
            const tgt = row.targetLevel ?? 0;

            return (
              <button
                key={row.competencyId}
                type="button"
                onClick={() => {
                  setSelected(row);
                  setActiveVideo(null);
                }}
                aria-haspopup="dialog"
                className={`sk-card sk-card-interactive group flex cursor-pointer flex-col justify-between border-t-4 ${accent} p-5 text-left focus:outline-none focus:ring-2 focus:ring-[#FF5A1F] focus:ring-offset-1`}
              >
                <div className="space-y-3">
                  <div className="flex items-start justify-between gap-2">
                    <div className="rounded-lg border border-[#D7DCE2] bg-[#F7F8FA] px-2.5 py-1.5">
                      <p className="font-mono text-xs font-semibold text-[#0F1115]">
                        {row.code}
                      </p>
                      <p className="text-[11px] font-medium text-[#646B75]">
                        {domainLabel}
                      </p>
                    </div>
                    <span
                      className={`inline-flex shrink-0 rounded-full border px-2.5 py-0.5 font-mono text-[10px] font-semibold uppercase tracking-wide ${status.cls}`}
                    >
                      {status.label}
                    </span>
                  </div>

                  <div>
                    <h3 className="text-sm font-semibold text-[#0F1115] group-hover:text-[#FF5A1F]">
                      {title}
                    </h3>
                    <p className="mt-1 line-clamp-2 text-xs leading-relaxed text-[#646B75]">
                      {locale === "hi" ? row.descriptionHi : row.descriptionEn}
                    </p>
                  </div>
                </div>

                <div className="mt-4 space-y-3 border-t border-[#E2E6EC] pt-3">
                  {/* 5-segment L1–L5 progress bar comparing Effective vs. Target */}
                  <div className="space-y-1.5">
                    <div className="grid grid-cols-5 gap-1.5" aria-hidden="true">
                      {[1, 2, 3, 4, 5].map((lvl) => {
                        const isEff = lvl <= eff;
                        const isTargetGap = !isEff && lvl <= tgt;
                        return (
                          <span
                            key={lvl}
                            className={`h-2 rounded-full ${
                              isEff
                                ? eff >= tgt && tgt > 0
                                  ? "bg-[#047857]"
                                  : "bg-[#FF5A1F]"
                                : isTargetGap
                                  ? "border border-dashed border-[#0F1115]/50 bg-[#EEF0F2]"
                                  : "bg-[#E2E6EC]"
                            }`}
                          />
                        );
                      })}
                    </div>
                    <div className="flex items-center justify-between gap-2 font-mono text-[11px] tabular-nums">
                      <div className="flex items-center gap-3">
                        <span className="text-[#646B75]">
                          Eff:{" "}
                          <strong className="text-[#0F1115]">
                            {row.effectiveLevel !== null ? `L${row.effectiveLevel}` : "—"}
                          </strong>
                        </span>
                        <span className="text-[#646B75]">
                          Tgt:{" "}
                          <strong className="text-[#0F1115]">
                            {row.targetLevel !== null ? `L${row.targetLevel}` : "—"}
                          </strong>
                        </span>
                      </div>
                      <span className="text-[#646B75]">
                        {Math.round(row.confidence * 100)}% conf
                      </span>
                    </div>
                  </div>

                  <div className="flex items-center justify-between font-mono text-[11px] font-medium">
                    <span className="text-[#646B75]">
                      {row.lectures.length} lecture{row.lectures.length === 1 ? "" : "s"} ·{" "}
                      {row.studyMaterialCount} resource{row.studyMaterialCount === 1 ? "" : "s"}
                    </span>
                    <span className="inline-flex items-center gap-0.5 text-[#0F1115] group-hover:text-[#FF5A1F]">
                      Details <ChevronRight className="h-3.5 w-3.5" aria-hidden="true" />
                    </span>
                  </div>
                </div>
              </button>
            );
          })}
        </div>
      </section>

      {/* Slide-Over Detail Drawer */}
      {selected && (
        <div
          className="fixed inset-0 z-40 flex justify-end bg-[#0F1115]/50 backdrop-blur-[1px]"
          role="presentation"
          onClick={(e) => {
            if (e.target === e.currentTarget) {
              setSelected(null);
              setActiveVideo(null);
            }
          }}
        >
          <div
            role="dialog"
            aria-modal="true"
            aria-label={`${selected.code} competency details`}
            className="flex h-full w-full max-w-2xl flex-col border-l border-[#D7DCE2] bg-white shadow-2xl"
          >
            <div className="flex items-start justify-between gap-4 border-b border-[#D7DCE2] bg-[#F7F8FA] px-6 py-5">
              <div className="space-y-1.5">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="rounded-md border border-[#D7DCE2] bg-white px-2 py-0.5 font-mono text-xs font-semibold text-[#0F1115]">
                    {selected.code} · {DOMAIN_LABELS[selected.domain] ?? selected.domain}
                  </span>
                  <span
                    className={`inline-flex rounded-full border px-2.5 py-0.5 font-mono text-[10px] font-semibold uppercase tracking-wide ${getStatusBadge(selected).cls}`}
                  >
                    {getStatusBadge(selected).label}
                  </span>
                </div>
                <h2 className="font-serif text-2xl font-normal text-[#0F1115]">
                  {locale === "hi" ? selected.nameHi : selected.nameEn}
                </h2>
                <p className="text-xs leading-relaxed text-[#646B75]">
                  {locale === "hi" ? selected.descriptionHi : selected.descriptionEn}
                </p>
              </div>
              <button
                type="button"
                onClick={() => {
                  setSelected(null);
                  setActiveVideo(null);
                }}
                aria-label="Close competency details"
                className="cursor-pointer rounded-lg border border-[#D7DCE2] bg-white p-1.5 text-[#0F1115] hover:border-[#0F1115]"
              >
                <X className="h-4 w-4" aria-hidden="true" />
              </button>
            </div>

            <div className="flex-1 space-y-6 overflow-y-auto p-6">
              <dl className="grid grid-cols-2 gap-3 sm:grid-cols-4">
                <div className="rounded-xl border border-[#D7DCE2] bg-[#F7F8FA] p-3">
                  <dt className="font-mono text-[10px] font-semibold uppercase tracking-wider text-[#646B75]">
                    Effective
                  </dt>
                  <dd className="mt-1 font-mono text-lg font-bold text-[#0F1115]">
                    {selected.effectiveLevel !== null ? `L${selected.effectiveLevel}` : "—"}
                  </dd>
                </div>
                <div className="rounded-xl border border-[#D7DCE2] bg-[#F7F8FA] p-3">
                  <dt className="font-mono text-[10px] font-semibold uppercase tracking-wider text-[#646B75]">
                    Target
                  </dt>
                  <dd className="mt-1 font-mono text-lg font-bold text-[#0F1115]">
                    {selected.targetLevel !== null ? `L${selected.targetLevel}` : "—"}
                  </dd>
                </div>
                <div className="rounded-xl border border-[#D7DCE2] bg-[#F7F8FA] p-3">
                  <dt className="font-mono text-[10px] font-semibold uppercase tracking-wider text-[#646B75]">
                    Confidence
                  </dt>
                  <dd className="mt-1 font-mono text-lg font-bold text-[#0F1115]">
                    {Math.round(selected.confidence * 100)}%
                  </dd>
                </div>
                <div className="rounded-xl border border-[#D7DCE2] bg-[#F7F8FA] p-3">
                  <dt className="font-mono text-[10px] font-semibold uppercase tracking-wider text-[#646B75]">
                    Validity
                  </dt>
                  <dd className="mt-1 font-mono text-lg font-bold text-[#0F1115]">
                    {selected.validityMonths} mo
                  </dd>
                </div>
              </dl>

              {/* Mapped Lectures & Resources */}
              <section className="space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <h3 className="font-serif text-lg font-normal text-[#0F1115]">
                    Mapped Lectures &amp; Study Materials
                  </h3>
                  <Link
                    href={`/catalog?competency=${encodeURIComponent(selected.code)}&tab=materials`}
                    onClick={(e) => e.stopPropagation()}
                    className="sk-btn-hot cursor-pointer px-3.5 py-1.5 text-xs"
                  >
                    <BookOpen className="h-3.5 w-3.5" aria-hidden="true" />
                    Resources ({selected.studyMaterialCount})
                  </Link>
                </div>

                {selected.lectures.length === 0 ? (
                  <p className="rounded-xl border border-dashed border-[#D7DCE2] bg-[#F7F8FA] px-4 py-4 text-xs text-[#646B75]">
                    No video lectures mapped to {selected.code} yet. Use the Resources button to browse study materials in the Library.
                  </p>
                ) : (
                  <ul className="space-y-2">
                    {selected.lectures.map((lec) => {
                      const lecTitle = locale === "hi" ? lec.titleHi : lec.titleEn;
                      return (
                        <li
                          key={lec.id}
                          className="flex flex-wrap items-center gap-2 rounded-xl border border-[#D7DCE2] bg-[#F7F8FA] p-2.5 transition-colors hover:border-[#0F1115]"
                        >
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              handleOpenLecture(selected.code, lec);
                            }}
                            className="flex min-w-0 flex-1 cursor-pointer items-center gap-3 rounded-lg px-2 py-1.5 text-left transition-colors hover:bg-white focus:outline-none focus:ring-2 focus:ring-[#FF5A1F]"
                          >
                            <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-[#FF5A1F] text-white">
                              <Play className="h-3.5 w-3.5 fill-current" aria-hidden="true" />
                            </span>
                            <span className="min-w-0 flex-1">
                              <span className="block text-xs font-semibold text-[#0F1115]">
                                {lecTitle}
                              </span>
                            </span>
                          </button>

                          <Link
                            href={`/catalog?competency=${encodeURIComponent(selected.code)}&tab=materials`}
                            onClick={(e) => e.stopPropagation()}
                            className="sk-btn-dark shrink-0 cursor-pointer px-3 py-1.5 text-xs"
                          >
                            <BookOpen className="h-3 w-3" aria-hidden="true" />
                            Resources
                          </Link>
                        </li>
                      );
                    })}
                  </ul>
                )}
              </section>

              {/* Timeline */}
              <section className="space-y-2.5">
                <h3 className="font-serif text-lg font-normal text-[#0F1115]">
                  {timelineHeading}
                </h3>
                {selected.recentEvidence.length === 0 ? (
                  <p className="rounded-xl border border-dashed border-[#D7DCE2] bg-[#F7F8FA] px-4 py-4 text-xs text-[#646B75]">
                    No evidence entries recorded for this competency yet.
                  </p>
                ) : (
                  <ol className="space-y-2.5 border-l-2 border-[#D7DCE2] pl-4">
                    {selected.recentEvidence.map((ev) => (
                      <li
                        key={ev.id}
                        className="relative rounded-xl border border-[#D7DCE2] bg-[#F7F8FA] p-3 text-xs"
                      >
                        <span
                          className="absolute -left-[22px] top-4 h-2.5 w-2.5 rounded-full border-2 border-white bg-[#FF5A1F]"
                          aria-hidden="true"
                        />
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <span className="font-mono font-bold text-[#0F1115]">
                            {ev.source} · L{ev.level}
                          </span>
                          <span className="font-mono text-[11px] tabular-nums text-[#646B75]">
                            w={ev.weight} · {Math.round(ev.confidence * 100)}% conf
                          </span>
                        </div>
                        <p className="mt-1 text-[11px] text-[#646B75]">
                          Observed: <strong className="text-[#0F1115]">{formatDateShort(ev.observedAt)}</strong> ·
                          Expires: <strong className="text-[#0F1115]">{formatDateShort(ev.expiresAt)}</strong>
                          {ev.verifiedByEmail ? ` · By: ${ev.verifiedByEmail}` : ""}
                        </p>
                        {ev.notes && (
                          <p className="mt-1 text-[11px] text-[#2A2E35]">{ev.notes}</p>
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

      {/* Cinema-Framed Top-Level YouTube Lecture Modal */}
      {activeVideo && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label={activeVideo.title}
          className="fixed inset-0 z-50 flex items-center justify-center bg-[#0F1115]/85 p-4 backdrop-blur-xs"
          onClick={(e) => {
            if (e.target === e.currentTarget) {
              setActiveVideo(null);
            }
          }}
        >
          <div className="w-full max-w-3xl space-y-3 rounded-2xl border border-white/10 bg-[#0F1115] p-5 text-white shadow-2xl">
            <div className="flex items-start justify-between gap-4">
              <h3 className="min-w-0 flex-1 font-serif text-xl font-normal text-white">
                {activeVideo.title}
              </h3>
              <button
                type="button"
                onClick={() => setActiveVideo(null)}
                className="cursor-pointer rounded-full border border-white/20 px-3 py-1 text-xs font-semibold text-white hover:bg-white/10"
              >
                Close
              </button>
            </div>
            <div className="aspect-video w-full overflow-hidden rounded-xl bg-black">
              <iframe
                src={`https://www.youtube-nocookie.com/embed/${activeVideo.videoId}?autoplay=1&rel=0`}
                title={activeVideo.title}
                allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
                allowFullScreen
                className="h-full w-full"
              />
            </div>
            <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
              <Link
                href={`/catalog?competency=${encodeURIComponent(activeVideo.competencyCode)}&tab=materials`}
                onClick={(e) => e.stopPropagation()}
                className="sk-btn-hot cursor-pointer px-4 py-1.5 text-xs"
              >
                <BookOpen className="h-3.5 w-3.5" aria-hidden="true" />
                Resources
              </Link>
              <a
                href={activeVideo.externalUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex cursor-pointer items-center gap-1.5 rounded-full border border-white/20 px-4 py-1.5 text-xs font-semibold text-white hover:bg-white/10"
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
