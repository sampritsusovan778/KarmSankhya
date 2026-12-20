"use client";

import { useRouter } from "next/navigation";
import { useEffect, useState, type FormEvent } from "react";
import { BookOpen, GraduationCap, PlayCircle, FileText, ExternalLink, Search } from "lucide-react";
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
    bar: "bg-emerald-700",
    badge: "border-emerald-200 bg-emerald-50 text-emerald-900",
    Icon: GraduationCap,
  },
  TPAC_BATCH: {
    label: "NSSTA TPAC Batch",
    bar: "bg-indigo-700",
    badge: "border-indigo-200 bg-indigo-50 text-indigo-900",
    Icon: GraduationCap,
  },
  LECTURE_VIDEO: {
    label: "Video Lecture",
    bar: "bg-red-700",
    badge: "border-red-200 bg-red-50 text-red-900",
    Icon: PlayCircle,
  },
  STUDY_MATERIAL: {
    label: "Open Book / PDF",
    bar: "bg-amber-600",
    badge: "border-amber-200 bg-amber-50 text-amber-950",
    Icon: BookOpen,
  },
  APPROVED_UPLOAD: {
    label: "NSSTA Manual",
    bar: "bg-blue-900",
    badge: "border-blue-200 bg-blue-50 text-blue-900",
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

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-md border-2 border-slate-200 bg-white p-3.5 shadow-xs">
        <div role="tablist" aria-label="Library resource type" className="flex flex-wrap gap-1.5">
          {tabs.map((t) => {
            const selected = initialTab === t.key;
            return (
              <button
                key={t.key}
                type="button"
                role="tab"
                aria-selected={selected}
                onClick={() => updateFilters({ tab: t.key })}
                className={`rounded-md px-3 py-1.5 text-xs font-semibold transition-colors ${
                  selected
                    ? "bg-blue-900 text-white"
                    : "border border-slate-200 bg-slate-50 text-slate-700 hover:bg-slate-200"
                }`}
              >
                {t.label}
              </button>
            );
          })}
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <select
            aria-label="Filter by competency"
            value={initialCompetency}
            onChange={(e) => updateFilters({ competency: e.target.value })}
            className="rounded-md border border-slate-300 bg-white px-2.5 py-1.5 text-xs font-medium text-slate-800"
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
                className="pointer-events-none absolute left-2.5 top-2 h-3.5 w-3.5 text-slate-400"
                aria-hidden="true"
              />
              <input
                type="search"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder={locale === "hi" ? "खोजें..." : "Search library..."}
                className="w-48 rounded-md border border-slate-300 py-1.5 pl-8 pr-2.5 text-xs"
              />
            </div>
            <button
              type="submit"
              className="rounded-md border border-slate-300 bg-white px-3 py-1.5 text-xs font-semibold text-slate-800 hover:bg-slate-100"
            >
              {locale === "hi" ? "फ़िल्टर" : "Filter"}
            </button>
          </form>
        </div>
      </div>

      {resources.length === 0 ? (
        <div className="rounded-md border-2 border-dashed border-slate-300 bg-white p-10 text-center text-sm text-slate-600">
          No library resources match the current filter.{" "}
          <button
            type="button"
            onClick={() => updateFilters({ tab: "all", competency: "", q: "" })}
            className="font-semibold text-blue-900 underline"
          >
            Clear filters
          </button>
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-3">
          {resources.map((item) => {
            const visual = TYPE_VISUALS[item.kind];
            const Icon = visual.Icon;

            return (
              <article
                key={`${item.kind}-${item.id}`}
                className="group flex flex-col overflow-hidden rounded-md border-2 border-slate-200 bg-white shadow-xs transition-all hover:-translate-y-0.5 hover:border-blue-800 hover:shadow-sm"
              >
                <div className={`h-1.5 w-full ${visual.bar}`} aria-hidden="true" />

                {item.youtubeVideoId && (
                  <button
                    type="button"
                    onClick={() => setActiveVideo(item)}
                    className="relative block aspect-video w-full overflow-hidden bg-slate-900 text-left"
                    aria-label={`Play lecture: ${item.titleEn}`}
                  >
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img
                      src={`https://i.ytimg.com/vi/${item.youtubeVideoId}/hqdefault.jpg`}
                      alt={item.titleEn}
                      className="h-full w-full object-cover opacity-90 transition-opacity group-hover:opacity-100"
                    />
                    <span className="absolute inset-0 flex items-center justify-center bg-slate-950/25">
                      <span className="inline-flex h-12 w-12 items-center justify-center rounded-full bg-red-600/95 text-white shadow-md">
                        <PlayCircle className="h-6 w-6" aria-hidden="true" />
                      </span>
                    </span>
                  </button>
                )}

                <div className="flex flex-1 flex-col justify-between p-4 space-y-3">
                  <div className="space-y-2">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span
                        className={`inline-flex items-center gap-1 rounded border px-2 py-0.5 text-[10px] font-bold uppercase tracking-wide ${visual.badge}`}
                      >
                        <Icon className="h-3 w-3" aria-hidden="true" />
                        {visual.label}
                      </span>
                      <span className="font-mono text-[11px] font-semibold text-slate-500">
                        {item.externalId}
                      </span>
                    </div>

                    <h2 className="text-sm font-bold leading-snug text-slate-900">
                      {locale === "hi" ? item.titleHi : item.titleEn}
                    </h2>
                    <p className="line-clamp-2 text-xs leading-relaxed text-slate-600">
                      {item.description}
                    </p>
                    <p className="text-[11px] font-medium text-slate-500">
                      {item.provider}
                      {item.durationHours !== null ? ` · ${item.durationHours}h` : ""}
                    </p>

                    <div className="flex flex-wrap gap-1.5 pt-0.5">
                      {item.competencyCodes.map((code) => (
                        <button
                          key={code}
                          type="button"
                          onClick={() => updateFilters({ competency: code })}
                          className="rounded border border-slate-200 bg-slate-100 px-2 py-0.5 font-mono text-[10px] font-semibold text-slate-800 hover:border-blue-800 hover:bg-blue-50 hover:text-blue-900"
                        >
                          {code}
                        </button>
                      ))}
                    </div>

                    {item.batches.length > 0 && (
                      <div className="rounded border border-slate-200 bg-slate-50 p-2 text-[11px]">
                        {item.batches.map((b) => (
                          <div key={b.id} className="flex flex-wrap justify-between gap-2">
                            <span className="font-mono font-semibold text-slate-800">
                              {b.batchCode}
                            </span>
                            <span className="text-slate-600">{b.startDate.slice(0, 10)}</span>
                            <span className="font-mono text-slate-700">
                              {b.seatsBooked}/{b.seatCapacity} seats
                            </span>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>

                  <div className="flex flex-wrap gap-2 border-t border-slate-100 pt-3">
                    {item.youtubeVideoId && (
                      <button
                        type="button"
                        onClick={() => setActiveVideo(item)}
                        className="rounded-md bg-blue-900 px-3 py-1.5 text-xs font-semibold text-white hover:bg-blue-950"
                      >
                        Watch Lecture
                      </button>
                    )}
                    {item.chunks && item.chunks.length > 0 && (
                      <button
                        type="button"
                        onClick={() => setReadingMaterial(item)}
                        className="rounded-md bg-blue-900 px-3 py-1.5 text-xs font-semibold text-white hover:bg-blue-950"
                      >
                        Read Chapters
                      </button>
                    )}
                    {item.resourceUrl && (
                      <a
                        href={item.resourceUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1 rounded-md border border-slate-300 bg-white px-3 py-1.5 text-xs font-semibold text-slate-800 hover:bg-slate-100"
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

      {activeVideo && activeVideo.youtubeVideoId && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label={activeVideo.titleEn}
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/75 p-4"
          onClick={(e) => {
            if (e.target === e.currentTarget) setActiveVideo(null);
          }}
        >
          <div className="w-full max-w-3xl rounded-lg bg-white p-4 shadow-xl space-y-3">
            <div className="flex items-start justify-between gap-4">
              <div>
                <h3 className="text-base font-bold text-slate-900">{activeVideo.titleEn}</h3>
                <p className="text-xs text-slate-600">{activeVideo.provider}</p>
              </div>
              <button
                type="button"
                onClick={() => setActiveVideo(null)}
                className="rounded border border-slate-300 px-2.5 py-1 text-xs font-semibold text-slate-800 hover:bg-slate-100"
              >
                Close
              </button>
            </div>
            <div className="aspect-video w-full overflow-hidden rounded bg-slate-900">
              <iframe
                src={`https://www.youtube-nocookie.com/embed/${activeVideo.youtubeVideoId}`}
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
                className="rounded border border-slate-300 bg-white px-3 py-1.5 text-xs font-semibold text-slate-800 hover:bg-slate-100"
              >
                Open on YouTube ↗
              </a>
            </div>
          </div>
        </div>
      )}

      {readingMaterial && readingMaterial.chunks && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label={readingMaterial.titleEn}
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/75 p-4"
          onClick={(e) => {
            if (e.target === e.currentTarget) setReadingMaterial(null);
          }}
        >
          <div className="max-h-[85vh] w-full max-w-3xl overflow-y-auto rounded-lg bg-white p-5 shadow-xl space-y-4">
            <div className="flex items-start justify-between gap-4">
              <div>
                <h3 className="text-base font-bold text-slate-900">{readingMaterial.titleEn}</h3>
                <p className="text-xs text-slate-600">{readingMaterial.description}</p>
              </div>
              <button
                type="button"
                onClick={() => setReadingMaterial(null)}
                className="rounded border border-slate-300 px-2.5 py-1 text-xs font-semibold text-slate-800 hover:bg-slate-100"
              >
                Close
              </button>
            </div>
            <div className="space-y-3">
              {readingMaterial.chunks.map((chunk) => (
                <article
                  key={chunk.id}
                  className="rounded border border-slate-200 bg-slate-50 p-3 text-xs leading-relaxed text-slate-800"
                >
                  <p className="mb-1 font-mono text-[11px] font-semibold text-blue-900">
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
