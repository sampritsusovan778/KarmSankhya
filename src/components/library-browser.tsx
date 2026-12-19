"use client";

import { useRouter } from "next/navigation";
import { useState, type FormEvent } from "react";
import type { LibraryResourceItem } from "@/modules/catalog-igot/service";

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
    { key: "all", label: "All Resources" },
    { key: "courses", label: "Courses & TPAC" },
    { key: "lectures", label: "Video Lectures" },
    { key: "materials", label: "Study Materials" },
  ];

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-slate-200 bg-white p-3">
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
                className={`rounded px-3 py-1.5 text-xs font-semibold ${
                  selected
                    ? "bg-blue-900 text-white"
                    : "border border-slate-200 bg-slate-50 text-slate-700 hover:bg-slate-100"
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
            className="rounded border border-slate-300 bg-white px-2.5 py-1.5 text-xs"
          >
            <option value="">All Competencies</option>
            {competencies.map((c) => (
              <option key={c.code} value={c.code}>
                {c.code} — {c.nameEn}
              </option>
            ))}
          </select>

          <form onSubmit={onSearchSubmit} className="flex gap-1.5">
            <input
              type="search"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search library..."
              className="w-44 rounded border border-slate-300 px-2.5 py-1.5 text-xs"
            />
            <button
              type="submit"
              className="rounded border border-slate-300 bg-white px-2.5 py-1.5 text-xs font-semibold text-slate-800 hover:bg-slate-100"
            >
              Filter
            </button>
          </form>
        </div>
      </div>

      {resources.length === 0 ? (
        <div className="rounded-lg border border-slate-200 bg-white p-8 text-center text-sm text-slate-600">
          No library resources match the current filter.
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
          {resources.map((item) => {
            const badgeStyle =
              item.kind === "LECTURE_VIDEO"
                ? "border-red-200 bg-red-50 text-red-800"
                : item.kind === "STUDY_MATERIAL" || item.kind === "APPROVED_UPLOAD"
                  ? "border-amber-200 bg-amber-50 text-amber-900"
                  : item.kind === "TPAC_BATCH"
                    ? "border-indigo-200 bg-indigo-50 text-indigo-800"
                    : "border-emerald-200 bg-emerald-50 text-emerald-900";

            return (
              <article
                key={`${item.kind}-${item.id}`}
                className="flex flex-col justify-between rounded-lg border border-slate-200 bg-white p-5 space-y-3"
              >
                <div className="space-y-2">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="font-mono text-xs font-semibold text-slate-600">
                      {item.externalId}
                    </span>
                    <span className={`rounded border px-2 py-0.5 text-[11px] font-semibold ${badgeStyle}`}>
                      {item.kind.replace(/_/g, " ")}
                    </span>
                  </div>

                  <h2 className="text-base font-bold text-slate-900">
                    {locale === "hi" ? item.titleHi : item.titleEn}
                  </h2>
                  <p className="text-xs text-slate-600">{item.description}</p>
                  <p className="text-[11px] text-slate-500">
                    Provider: {item.provider}
                    {item.durationHours !== null ? ` · ${item.durationHours}h` : ""}
                  </p>

                  <div className="flex flex-wrap gap-1.5">
                    {item.competencyCodes.map((code) => (
                      <span
                        key={code}
                        className="rounded bg-slate-100 px-2 py-0.5 font-mono text-[11px] text-slate-800"
                      >
                        {code}
                      </span>
                    ))}
                  </div>

                  {item.batches.length > 0 && (
                    <div className="rounded border border-slate-200 bg-slate-50 p-2 text-xs">
                      {item.batches.map((b) => (
                        <div key={b.id} className="flex flex-wrap justify-between gap-2">
                          <span className="font-mono font-semibold text-slate-800">
                            {b.batchCode}
                          </span>
                          <span className="text-slate-600">{b.startDate.slice(0, 10)}</span>
                          <span className="font-mono text-slate-700">
                            Seats: {b.seatsBooked}/{b.seatCapacity}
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
                      className="rounded bg-blue-900 px-3 py-1.5 text-xs font-semibold text-white hover:bg-blue-950"
                    >
                      Watch Lecture
                    </button>
                  )}
                  {item.chunks && item.chunks.length > 0 && (
                    <button
                      type="button"
                      onClick={() => setReadingMaterial(item)}
                      className="rounded bg-blue-900 px-3 py-1.5 text-xs font-semibold text-white hover:bg-blue-950"
                    >
                      Read Material
                    </button>
                  )}
                  {item.resourceUrl && (
                    <a
                      href={item.resourceUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="rounded border border-slate-300 bg-white px-3 py-1.5 text-xs font-semibold text-slate-800 hover:bg-slate-100"
                    >
                      {item.youtubeVideoId ? "Open on YouTube ↗" : "Open Resource ↗"}
                    </a>
                  )}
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
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/70 p-4"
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
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/70 p-4"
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
