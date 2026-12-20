"use client";

import Link from "next/link";
import { useEffect, useState } from "react";

interface LectureRef {
  id: string;
  titleEn: string;
  youtubeVideoId: string | null;
  resourceUrl: string | null;
}

function resolveYouTubeId(
  youtubeVideoId: string | null,
  resourceUrl: string | null
): string | null {
  const direct = youtubeVideoId?.trim();
  if (direct && /^[A-Za-z0-9_-]{6,}$/.test(direct)) return direct;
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
      if (vParam && /^[A-Za-z0-9_-]{6,}$/.test(vParam)) return vParam;
      if (parsed.searchParams.get("list")) return null;
      const parts = parsed.pathname.split("/").filter(Boolean);
      const embedIdx = parts.findIndex((p) => p === "embed" || p === "shorts");
      const candidate = embedIdx >= 0 ? parts[embedIdx + 1] : undefined;
      if (candidate && /^[A-Za-z0-9_-]{6,}$/.test(candidate)) return candidate;
    }
  } catch {
    return null;
  }
  return null;
}

export function CompetencyLectureButtons({
  competencyCode,
  lectures,
  studyMaterialCount,
}: {
  competencyCode: string;
  lectures: LectureRef[];
  studyMaterialCount: number;
}) {
  const [active, setActive] = useState<{
    title: string;
    videoId: string;
    externalUrl: string;
  } | null>(null);

  useEffect(() => {
    if (!active) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") setActive(null);
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [active]);

  return (
    <div className="space-y-1.5">
      {lectures.map((lec) => (
        <div key={lec.id} className="flex flex-wrap items-center gap-1.5">
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              const videoId = resolveYouTubeId(lec.youtubeVideoId, lec.resourceUrl);
              if (videoId) {
                setActive({
                  title: lec.titleEn,
                  videoId,
                  externalUrl:
                    lec.resourceUrl ?? `https://www.youtube.com/watch?v=${videoId}`,
                });
              } else if (lec.resourceUrl) {
                window.open(lec.resourceUrl, "_blank", "noopener,noreferrer");
              }
            }}
            className="cursor-pointer rounded border border-blue-800 bg-white px-2 py-1 text-left text-[11px] font-semibold text-blue-900 hover:bg-blue-50"
          >
            {lec.titleEn}
          </button>
          <Link
            href={`/catalog?competency=${encodeURIComponent(competencyCode)}&tab=materials`}
            onClick={(e) => e.stopPropagation()}
            className="inline-flex cursor-pointer items-center rounded bg-slate-900 px-2 py-1 text-[11px] font-semibold text-white hover:bg-slate-800"
          >
            Resources
          </Link>
        </div>
      ))}
      <Link
        href={`/catalog?competency=${encodeURIComponent(competencyCode)}&tab=materials`}
        onClick={(e) => e.stopPropagation()}
        className="inline-block text-[11px] font-medium text-slate-700 underline hover:text-blue-900"
      >
        Study Materials in Library ({studyMaterialCount}) →
      </Link>

      {active && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label={active.title}
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/70 p-4"
          onClick={(e) => {
            if (e.target === e.currentTarget) setActive(null);
          }}
        >
          <div className="w-full max-w-3xl space-y-3 rounded-lg bg-white p-4 shadow-xl">
            <div className="flex items-start justify-between gap-4">
              <h3 className="text-base font-bold text-slate-900">{active.title}</h3>
              <button
                type="button"
                onClick={() => setActive(null)}
                className="cursor-pointer rounded border border-slate-300 px-2.5 py-1 text-xs font-semibold text-slate-800 hover:bg-slate-100"
              >
                Close
              </button>
            </div>
            <div className="aspect-video w-full overflow-hidden rounded bg-slate-900">
              <iframe
                src={`https://www.youtube-nocookie.com/embed/${active.videoId}?autoplay=1&rel=0`}
                title={active.title}
                allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
                allowFullScreen
                className="h-full w-full"
              />
            </div>
            <div className="flex justify-end">
              <a
                href={active.externalUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="cursor-pointer rounded border border-slate-300 bg-white px-3 py-1.5 text-xs font-semibold text-slate-800 hover:bg-slate-100"
              >
                Open on YouTube ↗
              </a>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
