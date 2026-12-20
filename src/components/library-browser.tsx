"use client";

import { useRouter } from "next/navigation";
import { useEffect, useState, type FormEvent } from "react";
import {
  BookOpen,
  ExternalLink,
  FileText,
  GraduationCap,
  PlayCircle,
  Search,
} from "lucide-react";
import type { LibraryResourceItem } from "@/modules/catalog-igot/service";

interface TypeVisual {
  label: string;
  bar: string;
  badge: string;
  Icon: typeof BookOpen;
}

const TYPE_VISUALS: Record<LibraryResourceItem["kind"], TypeVisual> = {
  COURSE: {
    label: "iGOT Course",
    bar: "bg-[#047857]",
    badge: "border-emerald-200 bg-emerald-50 text-[#047857]",
    Icon: GraduationCap,
  },
  TPAC_BATCH: {
    label: "NSSTA TPAC Batch",
    bar: "bg-[#0F1115]",
    badge: "border-[#D7DCE2] bg-[#F7F8FA] text-[#0F1115]",
    Icon: GraduationCap,
  },
  LECTURE_VIDEO: {
    label: "Video Lecture",
    bar: "bg-[#FF5A1F]",
    badge: "border-[#FF5A1F]/35 bg-[#FFE1D3] text-[#B8380B]",
    Icon: PlayCircle,
  },
  STUDY_MATERIAL: {
    label: "Open Book / PDF",
    bar: "bg-[#B45309]",
    badge: "border-amber-200 bg-amber-50 text-[#B45309]",
    Icon: BookOpen,
  },
  APPROVED_UPLOAD: {
    label: "NSSTA Manual",
    bar: "bg-[#0F1115]",
    badge: "border-[#D7DCE2] bg-[#EEF0F2] text-[#0F1115]",
    Icon: FileText,
  },
};

export function LibraryBrowser({
  resources,
  competencies,
  initialTab,
  initialCompetency,
  initialQuery,
  locale,
}: {
  resources: LibraryResourceItem[];
  competencies: Array<{ code: string; nameEn: string }>;
  initialTab: string;
  initialCompetency: string;
  initialQuery: string;
  locale: "en" | "hi";
}) {
  const router = useRouter();
  const [query, setQuery] = useState(initialQuery);
  const [activeVideo, setActiveVideo] = useState<LibraryResourceItem | null>(null);
  const [readingMaterial, setReadingMaterial] = useState<LibraryResourceItem | null>(null);

  useEffect(() => {
    if (!activeVideo && !readingMaterial) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        setActiveVideo(null);
        setReadingMaterial(null);
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [activeVideo, readingMaterial]);

  function updateFilters(next: { tab?: string; competency?: string; q?: string }) {
    const params = new URLSearchParams();
    const tab = next.tab ?? initialTab;
    const comp = next.competency ?? initialCompetency;
    const q = next.q ?? query;
    if (tab && tab !== "all") params.set("tab", tab);
    if (comp) params.set("competency", comp);
    if (q.trim()) params.set("q", q.trim());
    const qs = params.toString();
    router.push(qs ? `/catalog?${qs}` : "/catalog");
  }

  function onSearchSubmit(event: FormEvent) {
    event.preventDefault();
    updateFilters({ q: query });
  }

  const tabs = [
    { key: "all", label: locale === "hi" ? "सभी" : "All" },
    { key: "lectures", label: locale === "hi" ? "वीडियो व्याख्यान" : "Video Lectures" },
    { key: "materials", label: locale === "hi" ? "पुस्तकें एवं PDF" : "Books & Study PDFs" },
    { key: "courses", label: locale === "hi" ? "iGOT व TPAC पाठ्यक्रम" : "iGOT & TPAC Courses" },
  ];

  const countForTab = (key: string) => {
    if (initialTab === key) return resources.length;
    if (key === "all" && initialTab === "all") return resources.length;
    return null;
  };

  return (
    <div className="space-y-6">
      {/* Sleek Pill Filter Toolbar */}
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-[#D7DCE2] bg-white p-3.5">
        <div role="tablist" aria-label="Library resource type" className="flex flex-wrap gap-1.5">
          {tabs.map((t) => {
            const selected = initialTab === t.key;
            const badge = countForTab(t.key);
            return (
              <button
                key={t.key}
                type="button"
                role="tab"
                aria-selected={selected}
                onClick={() => updateFilters({ tab: t.key })}
                className={`inline-flex cursor-pointer items-center gap-1.5 rounded-full px-3.5 py-1.5 text-xs font-semibold transition-colors ${
                  selected
                    ? "bg-[#0F1115] text-white"
                    : "border border-[#D7DCE2] bg-[#F7F8FA] text-[#2A2E35] hover:border-[#0F1115]"
                }`}
              >
                <span>{t.label}</span>
                {badge !== null && (
                  <span
                    className={`rounded-full px-1.5 py-0.5 font-mono text-[10px] tabular-nums ${
                      selected ? "bg-[#FF5A1F] text-white" : "bg-[#EEF0F2] text-[#646B75]"
                    }`}
                  >
                    {badge}
                  </span>
                )}
              </button>
            );
          })}
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <select
            aria-label="Filter by competency"
            value={initialCompetency}
            onChange={(e) => updateFilters({ competency: e.target.value })}
            className="rounded-full border border-[#D7DCE2] bg-[#F7F8FA] px-3 py-1.5 text-xs font-medium text-[#0F1115]"
          >
            <option value="">{locale === "hi" ? "सभी दक्षताएँ" : "All Competencies"}</option>
            {competencies.map((c) => (
              <option key={c.code} value={c.code}>
                {c.code} — {c.nameEn}
              </option>
            ))}
          </select>

          <form onSubmit={onSearchSubmit} className="relative flex gap-1.5">
            <div className="relative">
              <Search
                className="pointer-events-none absolute left-3 top-2 h-3.5 w-3.5 text-[#646B75]"
                aria-hidden="true"
              />
              <input
                type="search"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder={locale === "hi" ? "खोजें..." : "Search library..."}
                className="w-48 rounded-full border border-[#D7DCE2] bg-[#F7F8FA] py-1.5 pl-8 pr-3 text-xs text-[#0F1115] focus:border-[#0F1115] focus:bg-white"
              />
            </div>
            <button
              type="submit"
              className="sk-btn-dark cursor-pointer px-3.5 py-1.5 text-xs"
            >
              {locale === "hi" ? "फ़िल्टर" : "Filter"}
            </button>
          </form>
        </div>
      </div>

      {resources.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-[#D7DCE2] bg-white p-12 text-center text-sm text-[#646B75]">
          No library resources match the current filter.{" "}
          <button
            type="button"
            onClick={() => updateFilters({ tab: "all", competency: "", q: "" })}
            className="cursor-pointer font-semibold text-[#FF5A1F] underline"
          >
            Clear filters
          </button>
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-5 md:grid-cols-2 xl:grid-cols-3">
          {resources.map((item) => {
            const visual = TYPE_VISUALS[item.kind];
            const Icon = visual.Icon;

            return (
              <article
                key={`${item.kind}-${item.id}`}
                className="sk-card sk-card-interactive group flex flex-col overflow-hidden"
              >
                <div className={`h-1 w-full ${visual.bar}`} aria-hidden="true" />

                {item.youtubeVideoId && (
                  <button
                    type="button"
                    onClick={() => setActiveVideo(item)}
                    className="relative block aspect-video w-full cursor-pointer overflow-hidden bg-[#0F1115] text-left"
                    aria-label={`Play lecture: ${item.titleEn}`}
                  >
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img
                      src={`https://i.ytimg.com/vi/${item.youtubeVideoId}/hqdefault.jpg`}
                      alt={item.titleEn}
                      className="h-full w-full object-cover opacity-90 transition-all duration-300 group-hover:scale-[1.03] group-hover:opacity-100"
                    />
                    <span className="absolute inset-0 flex items-center justify-center bg-[#0F1115]/25">
                      <span className="inline-flex h-12 w-12 items-center justify-center rounded-full bg-[#FF5A1F] text-white shadow-lg transition-transform group-hover:scale-105">
                        <PlayCircle className="h-6 w-6" aria-hidden="true" />
                      </span>
                    </span>
                  </button>
                )}

                <div className="flex flex-1 flex-col justify-between space-y-4 p-5">
                  <div className="space-y-2.5">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span
                        className={`inline-flex items-center gap-1 rounded-full border px-2.5 py-0.5 font-mono text-[10px] font-semibold uppercase tracking-wide ${visual.badge}`}
                      >
                        <Icon className="h-3 w-3" aria-hidden="true" />
                        {visual.label}
                      </span>
                      <span className="font-mono text-[10px] font-medium text-[#9DA4AE]">
                        {item.externalId}
                      </span>
                    </div>

                    <h2 className="text-sm font-semibold leading-snug text-[#0F1115]">
                      {locale === "hi" ? item.titleHi : item.titleEn}
                    </h2>
                    <p className="line-clamp-2 text-xs leading-relaxed text-[#646B75]">
                      {item.description}
                    </p>
                    <p className="font-mono text-[11px] text-[#646B75]">
                      {item.provider}
                      {item.durationHours !== null ? ` · ${item.durationHours}h` : ""}
                    </p>

                    <div className="flex flex-wrap gap-1.5 pt-0.5">
                      {item.competencyCodes.map((code) => (
                        <button
                          key={code}
                          type="button"
                          onClick={() => updateFilters({ competency: code })}
                          className="cursor-pointer rounded-full border border-[#D7DCE2] bg-[#F7F8FA] px-2.5 py-0.5 font-mono text-[10px] font-semibold text-[#0F1115] transition-colors hover:border-[#FF5A1F] hover:bg-[#FFE1D3] hover:text-[#B8380B]"
                        >
                          {code}
                        </button>
                      ))}
                    </div>

                    {item.batches.length > 0 && (
                      <div className="space-y-2 rounded-xl border border-[#E2E6EC] bg-[#F7F8FA] p-3 text-[11px]">
                        {item.batches.map((b) => {
                          const occPct =
                            b.seatCapacity > 0
                              ? Math.min(100, Math.round((b.seatsBooked / b.seatCapacity) * 100))
                              : 0;
                          return (
                            <div key={b.id} className="space-y-1">
                              <div className="flex flex-wrap justify-between gap-2">
                                <span className="font-mono font-semibold text-[#0F1115]">
                                  {b.batchCode}
                                </span>
                                <span className="font-mono text-[#646B75]">
                                  {b.startDate.slice(0, 10)} · {b.seatsBooked}/{b.seatCapacity}
                                </span>
                              </div>
                              <div className="h-1.5 w-full overflow-hidden rounded-full bg-[#E2E6EC]">
                                <div
                                  className={`h-full rounded-full ${
                                    occPct >= 90 ? "bg-[#B91C1C]" : "bg-[#FF5A1F]"
                                  }`}
                                  style={{ width: `${occPct}%` }}
                                />
                              </div>
                            </div>
                          );
                        })}
                      </div>
                    )}
                  </div>

                  <div className="flex flex-wrap gap-2 border-t border-[#E2E6EC] pt-3.5">
                    {item.youtubeVideoId && (
                      <button
                        type="button"
                        onClick={() => setActiveVideo(item)}
                        className="sk-btn-hot cursor-pointer px-3.5 py-1.5 text-xs"
                      >
                        Watch Lecture
                      </button>
                    )}
                    {item.chunks && item.chunks.length > 0 && (
                      <button
                        type="button"
                        onClick={() => setReadingMaterial(item)}
                        className="sk-btn-dark cursor-pointer px-3.5 py-1.5 text-xs"
                      >
                        Read Chapters
                      </button>
                    )}
                    {item.resourceUrl && (
                      <a
                        href={item.resourceUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex cursor-pointer items-center gap-1.5 rounded-full border border-[#D7DCE2] bg-white px-3.5 py-1.5 text-xs font-semibold text-[#0F1115] transition-colors hover:border-[#0F1115]"
                      >
                        {item.youtubeVideoId
                          ? "Open on YouTube"
                          : item.kind === "STUDY_MATERIAL"
                            ? "Open Book / PDF"
                            : "Open Resource"}
                        <ExternalLink className="h-3 w-3" aria-hidden="true" />
                      </a>
                    )}
                  </div>
                </div>
              </article>
            );
          })}
        </div>
      )}

      {/* Video Player Modal */}
      {activeVideo && activeVideo.youtubeVideoId && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label={activeVideo.titleEn}
          className="fixed inset-0 z-50 flex items-center justify-center bg-[#0F1115]/85 p-4 backdrop-blur-xs"
          onClick={(e) => {
            if (e.target === e.currentTarget) setActiveVideo(null);
          }}
        >
          <div className="w-full max-w-3xl space-y-3 rounded-2xl border border-white/10 bg-[#0F1115] p-5 text-white shadow-2xl">
            <div className="flex items-start justify-between gap-4">
              <div>
                <h3 className="font-serif text-xl font-normal text-white">
                  {activeVideo.titleEn}
                </h3>
                <p className="font-mono text-[11px] text-slate-400">{activeVideo.provider}</p>
              </div>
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
                src={`https://www.youtube-nocookie.com/embed/${activeVideo.youtubeVideoId}?autoplay=1&rel=0`}
                title={activeVideo.titleEn}
                allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
                allowFullScreen
                className="h-full w-full"
              />
            </div>
            <div className="flex justify-end">
              <a
                href={`https://www.youtube.com/watch?v=${activeVideo.youtubeVideoId}`}
                target="_blank"
                rel="noopener noreferrer"
                className="sk-btn-hot cursor-pointer px-4 py-1.5 text-xs"
              >
                Open on YouTube ↗
              </a>
            </div>
          </div>
        </div>
      )}

      {/* Chapter Reader Modal */}
      {readingMaterial && readingMaterial.chunks && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label={readingMaterial.titleEn}
          className="fixed inset-0 z-50 flex items-center justify-center bg-[#0F1115]/75 p-4 backdrop-blur-xs"
          onClick={(e) => {
            if (e.target === e.currentTarget) setReadingMaterial(null);
          }}
        >
          <div className="max-h-[85vh] w-full max-w-3xl space-y-4 overflow-y-auto rounded-2xl border border-[#D7DCE2] bg-white p-6 shadow-2xl">
            <div className="flex items-start justify-between gap-4 border-b border-[#E2E6EC] pb-3">
              <div>
                <h3 className="font-serif text-2xl font-normal text-[#0F1115]">
                  {readingMaterial.titleEn}
                </h3>
                <p className="mt-1 text-xs text-[#646B75]">{readingMaterial.description}</p>
              </div>
              <button
                type="button"
                onClick={() => setReadingMaterial(null)}
                className="cursor-pointer rounded-full border border-[#D7DCE2] px-3 py-1 text-xs font-semibold text-[#0F1115] hover:border-[#0F1115]"
              >
                Close
              </button>
            </div>
            <div className="space-y-3">
              {readingMaterial.chunks.map((chunk) => (
                <article
                  key={chunk.id}
                  className="rounded-xl border border-[#E2E6EC] bg-[#F7F8FA] p-4 text-xs leading-relaxed text-[#2A2E35]"
                >
                  <p className="mb-1.5 font-mono text-[10px] font-semibold uppercase tracking-wider text-[#FF5A1F]">
                    {chunk.pageNumber !== null
                      ? `Page ${chunk.pageNumber}`
                      : `Chunk ${chunk.chunkIndex + 1}`}
                  </p>
                  <p>{chunk.content}</p>
                </article>
              ))}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
