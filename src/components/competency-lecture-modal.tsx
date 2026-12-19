"use client";

import Link from "next/link";
import { useState } from "react";

interface LectureRef {
  externalId: string;
  titleEn: string;
  provider: string;
  youtubeVideoId: string;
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
  const [active, setActive] = useState<LectureRef | null>(null);

  return (
    <div className="space-y-1.5">
      {lectures.map((lec) => (
        <button
          key={lec.externalId}
          type="button"
          onClick={() => setActive(lec)}
          className="block rounded border border-blue-800 bg-white px-2 py-1 text-left text-[11px] font-semibold text-blue-900 hover:bg-blue-50"
        >
          ▶ Watch Lecture
        </button>
      ))}
      <Link
        href={`/catalog?competency=${encodeURIComponent(competencyCode)}&tab=materials`}
        className="inline-block text-[11px] font-medium text-slate-700 underline hover:text-blue-900"
      >
        Study Materials in Library ({studyMaterialCount}) →
      </Link>

      {active && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label={active.titleEn}
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/70 p-4"
        >
          <div className="w-full max-w-3xl rounded-lg bg-white p-4 shadow-xl space-y-3">
            <div className="flex items-start justify-between gap-4">
              <div>
                <p className="font-mono text-[11px] font-semibold text-blue-900">
                  {competencyCode} · {active.externalId}
                </p>
                <h3 className="text-base font-bold text-slate-900">{active.titleEn}</h3>
                <p className="text-xs text-slate-600">{active.provider}</p>
              </div>
              <button
                type="button"
                onClick={() => setActive(null)}
                className="rounded border border-slate-300 px-2.5 py-1 text-xs font-semibold text-slate-800 hover:bg-slate-100"
              >
                Close
              </button>
            </div>
            <div className="aspect-video w-full overflow-hidden rounded bg-slate-900">
              <iframe
                src={`https://www.youtube-nocookie.com/embed/${active.youtubeVideoId}`}
                title={active.titleEn}
                allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
                allowFullScreen
                className="h-full w-full"
              />
            </div>
            <div className="flex justify-end">
              <a
                href={`https://www.youtube.com/watch?v=${active.youtubeVideoId}`}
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
    </div>
  );
}
