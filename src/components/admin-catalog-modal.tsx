"use client";

import { useRouter } from "next/navigation";
import { useEffect, useState, type FormEvent } from "react";
import { Plus, X } from "lucide-react";

interface CompetencyOption {
  id: string;
  code: string;
  nameEn: string;
}

interface CourseOption {
  id: string;
  externalId: string;
  titleEn: string;
}

export function AdminCatalogModal({
  competencies,
  courses,
}: {
  competencies: CompetencyOption[];
  courses: CourseOption[];
}) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [mode, setMode] = useState<"resource" | "batch">("resource");
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState<{ kind: "ok" | "err"; text: string } | null>(null);

  // Resource fields
  const [externalId, setExternalId] = useState("");
  const [source, setSource] = useState<"IGOT_KARMAYOGI" | "NSSTA_TPAC" | "OPEN_SOURCE" | "YOUTUBE_LECTURE">("IGOT_KARMAYOGI");
  const [resourceType, setResourceType] = useState<"COURSE" | "TPAC_BATCH" | "LECTURE_VIDEO" | "STUDY_MATERIAL">("COURSE");
  const [titleEn, setTitleEn] = useState("");
  const [provider, setProvider] = useState("");
  const [description, setDescription] = useState("");
  const [durationHours, setDurationHours] = useState("2");
  const [difficultyLevel, setDifficultyLevel] = useState("2");
  const [resourceUrl, setResourceUrl] = useState("");
  const [youtubeVideoId, setYoutubeVideoId] = useState("");
  const [competencyId, setCompetencyId] = useState(competencies[0]?.id ?? "");
  const [grantsLevel, setGrantsLevel] = useState("3");

  // Batch fields
  const [catalogItemId, setCatalogItemId] = useState(courses[0]?.id ?? "");
  const [batchCode, setBatchCode] = useState("");
  const [location, setLocation] = useState("NSSTA Greater Noida");
  const [startDate, setStartDate] = useState("");
  const [endDate, setEndDate] = useState("");
  const [seatCapacity, setSeatCapacity] = useState("30");
  const [seatsBooked, setSeatsBooked] = useState("0");

  useEffect(() => {
    if (!open) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") setOpen(false);
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [open]);

  async function onSubmitResource(e: FormEvent) {
    e.preventDefault();
    setBusy(true);
    setNotice(null);
    try {
      const res = await fetch("/api/catalog", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          externalId: externalId.trim(),
          source,
          resourceType,
          titleEn: titleEn.trim(),
          provider: provider.trim(),
          description: description.trim(),
          durationHours: Number(durationHours),
          difficultyLevel: Number(difficultyLevel),
          resourceUrl: resourceUrl.trim() || null,
          youtubeVideoId: youtubeVideoId.trim() || null,
          competencyId,
          grantsLevel: Number(grantsLevel),
        }),
      });
      const body = (await res.json()) as { error?: string };
      if (!res.ok) {
        setNotice({ kind: "err", text: body.error ?? "Failed to save library resource." });
        return;
      }
      setNotice({ kind: "ok", text: `Saved resource ${externalId.trim()} to catalog.` });
      setExternalId("");
      setTitleEn("");
      setDescription("");
      setResourceUrl("");
      setYoutubeVideoId("");
      router.refresh();
    } finally {
      setBusy(false);
    }
  }

  async function onSubmitBatch(e: FormEvent) {
    e.preventDefault();
    setBusy(true);
    setNotice(null);
    try {
      const res = await fetch("/api/catalog/batches", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          catalogItemId,
          batchCode: batchCode.trim(),
          location: location.trim(),
          startDate,
          endDate,
          seatCapacity: Number(seatCapacity),
          seatsBooked: Number(seatsBooked),
          status: "OPEN",
        }),
      });
      const body = (await res.json()) as { error?: string };
      if (!res.ok) {
        setNotice({ kind: "err", text: body.error ?? "Failed to schedule TPAC batch." });
        return;
      }
      setNotice({ kind: "ok", text: `Scheduled TPAC batch ${batchCode.trim()}.` });
      setBatchCode("");
      router.refresh();
    } finally {
      setBusy(false);
    }
  }

  return (
    <>
      <button
        type="button"
        onClick={() => {
          setOpen(true);
          setNotice(null);
        }}
        className="inline-flex cursor-pointer items-center gap-1.5 rounded bg-blue-900 px-3.5 py-2 text-xs font-semibold text-white hover:bg-blue-950"
      >
        <Plus className="h-3.5 w-3.5" aria-hidden="true" />
        Add Library Resource / TPAC Batch
      </button>

      {open && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Manage Library Resource or TPAC Batch"
          className="fixed inset-0 z-50 flex justify-end bg-slate-950/55"
          onClick={(e) => {
            if (e.target === e.currentTarget) setOpen(false);
          }}
        >
          <div className="flex h-full w-full max-w-xl flex-col bg-white shadow-2xl">
            <div className="flex items-start justify-between border-b border-slate-200 px-5 py-4">
              <div>
                <h2 className="text-base font-bold text-slate-900">
                  Publish Library Resource or TPAC Batch
                </h2>
                <p className="text-xs text-slate-600">
                  ADMIN governance — recorded in the immutable audit trail.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setOpen(false)}
                aria-label="Close"
                className="cursor-pointer rounded border border-slate-300 p-1.5 text-slate-700 hover:bg-slate-100"
              >
                <X className="h-4 w-4" aria-hidden="true" />
              </button>
            </div>

            <div className="flex gap-1 border-b border-slate-200 px-5 pt-3">
              <button
                type="button"
                onClick={() => {
                  setMode("resource");
                  setNotice(null);
                }}
                className={`cursor-pointer border-b-2 px-3 py-2 text-xs font-semibold ${
                  mode === "resource"
                    ? "border-blue-900 text-blue-900"
                    : "border-transparent text-slate-600"
                }`}
              >
                Library Resource
              </button>
              <button
                type="button"
                onClick={() => {
                  setMode("batch");
                  setNotice(null);
                }}
                className={`cursor-pointer border-b-2 px-3 py-2 text-xs font-semibold ${
                  mode === "batch"
                    ? "border-blue-900 text-blue-900"
                    : "border-transparent text-slate-600"
                }`}
              >
                Schedule TPAC Batch
              </button>
            </div>

            <div className="flex-1 overflow-y-auto p-5">
              {notice && (
                <div
                  role={notice.kind === "err" ? "alert" : "status"}
                  className={`mb-4 rounded border px-3 py-2 text-xs font-medium ${
                    notice.kind === "err"
                      ? "border-red-300 bg-red-50 text-red-800"
                      : "border-emerald-300 bg-emerald-50 text-emerald-900"
                  }`}
                >
                  {notice.text}
                </div>
              )}

              {mode === "resource" ? (
                <form onSubmit={onSubmitResource} className="space-y-3 text-xs">
                  <div className="grid grid-cols-2 gap-3">
                    <div>
                      <label className="block font-semibold text-slate-700">External ID</label>
                      <input
                        required
                        value={externalId}
                        onChange={(e) => setExternalId(e.target.value)}
                        placeholder="IGOT-STAT-301"
                        className="mt-1 block w-full rounded border border-slate-300 px-2.5 py-1.5"
                      />
                    </div>
                    <div>
                      <label className="block font-semibold text-slate-700">Source</label>
                      <select
                        value={source}
                        onChange={(e) => {
                          const v = e.target.value;
                          if (
                            v === "IGOT_KARMAYOGI" ||
                            v === "NSSTA_TPAC" ||
                            v === "OPEN_SOURCE" ||
                            v === "YOUTUBE_LECTURE"
                          ) {
                            setSource(v);
                          }
                        }}
                        className="mt-1 block w-full rounded border border-slate-300 bg-white px-2.5 py-1.5"
                      >
                        <option value="IGOT_KARMAYOGI">IGOT_KARMAYOGI</option>
                        <option value="NSSTA_TPAC">NSSTA_TPAC</option>
                        <option value="OPEN_SOURCE">OPEN_SOURCE</option>
                        <option value="YOUTUBE_LECTURE">YOUTUBE_LECTURE</option>
                      </select>
                    </div>
                  </div>

                  <div className="grid grid-cols-2 gap-3">
                    <div>
                      <label className="block font-semibold text-slate-700">Resource Type</label>
                      <select
                        value={resourceType}
                        onChange={(e) => {
                          const v = e.target.value;
                          if (
                            v === "COURSE" ||
                            v === "TPAC_BATCH" ||
                            v === "LECTURE_VIDEO" ||
                            v === "STUDY_MATERIAL"
                          ) {
                            setResourceType(v);
                          }
                        }}
                        className="mt-1 block w-full rounded border border-slate-300 bg-white px-2.5 py-1.5"
                      >
                        <option value="COURSE">COURSE</option>
                        <option value="TPAC_BATCH">TPAC_BATCH</option>
                        <option value="LECTURE_VIDEO">LECTURE_VIDEO</option>
                        <option value="STUDY_MATERIAL">STUDY_MATERIAL</option>
                      </select>
                    </div>
                    <div>
                      <label className="block font-semibold text-slate-700">Competency</label>
                      <select
                        value={competencyId}
                        onChange={(e) => setCompetencyId(e.target.value)}
                        className="mt-1 block w-full rounded border border-slate-300 bg-white px-2.5 py-1.5"
                      >
                        {competencies.map((c) => (
                          <option key={c.id} value={c.id}>
                            {c.code} — {c.nameEn}
                          </option>
                        ))}
                      </select>
                    </div>
                  </div>

                  <div>
                    <label className="block font-semibold text-slate-700">Title (English)</label>
                    <input
                      required
                      value={titleEn}
                      onChange={(e) => setTitleEn(e.target.value)}
                      className="mt-1 block w-full rounded border border-slate-300 px-2.5 py-1.5"
                    />
                  </div>

                  <div>
                    <label className="block font-semibold text-slate-700">Provider</label>
                    <input
                      required
                      value={provider}
                      onChange={(e) => setProvider(e.target.value)}
                      placeholder="NSSTA / iGOT / UNSD"
                      className="mt-1 block w-full rounded border border-slate-300 px-2.5 py-1.5"
                    />
                  </div>

                  <div>
                    <label className="block font-semibold text-slate-700">Description</label>
                    <textarea
                      required
                      rows={2}
                      value={description}
                      onChange={(e) => setDescription(e.target.value)}
                      className="mt-1 block w-full rounded border border-slate-300 px-2.5 py-1.5"
                    />
                  </div>

                  <div className="grid grid-cols-3 gap-3">
                    <div>
                      <label className="block font-semibold text-slate-700">Hours</label>
                      <input
                        type="number"
                        step="0.25"
                        min="0.25"
                        required
                        value={durationHours}
                        onChange={(e) => setDurationHours(e.target.value)}
                        className="mt-1 block w-full rounded border border-slate-300 px-2.5 py-1.5"
                      />
                    </div>
                    <div>
                      <label className="block font-semibold text-slate-700">Difficulty (1–5)</label>
                      <input
                        type="number"
                        min="1"
                        max="5"
                        required
                        value={difficultyLevel}
                        onChange={(e) => setDifficultyLevel(e.target.value)}
                        className="mt-1 block w-full rounded border border-slate-300 px-2.5 py-1.5"
                      />
                    </div>
                    <div>
                      <label className="block font-semibold text-slate-700">Grants L1–L5</label>
                      <input
                        type="number"
                        min="1"
                        max="5"
                        required
                        value={grantsLevel}
                        onChange={(e) => setGrantsLevel(e.target.value)}
                        className="mt-1 block w-full rounded border border-slate-300 px-2.5 py-1.5"
                      />
                    </div>
                  </div>

                  <div>
                    <label className="block font-semibold text-slate-700">Resource URL</label>
                    <input
                      type="url"
                      value={resourceUrl}
                      onChange={(e) => setResourceUrl(e.target.value)}
                      placeholder="https://..."
                      className="mt-1 block w-full rounded border border-slate-300 px-2.5 py-1.5"
                    />
                  </div>

                  <div>
                    <label className="block font-semibold text-slate-700">
                      YouTube Video ID (for LECTURE_VIDEO)
                    </label>
                    <input
                      value={youtubeVideoId}
                      onChange={(e) => setYoutubeVideoId(e.target.value)}
                      placeholder="e.g., uPsUjKLHLAg"
                      className="mt-1 block w-full rounded border border-slate-300 px-2.5 py-1.5 font-mono"
                    />
                  </div>

                  <button
                    type="submit"
                    disabled={busy}
                    className="w-full cursor-pointer rounded bg-blue-900 py-2 font-semibold text-white hover:bg-blue-950 disabled:opacity-50"
                  >
                    {busy ? "Saving..." : "Publish Library Resource"}
                  </button>
                </form>
              ) : (
                <form onSubmit={onSubmitBatch} className="space-y-3 text-xs">
                  <div>
                    <label className="block font-semibold text-slate-700">Course</label>
                    <select
                      value={catalogItemId}
                      onChange={(e) => setCatalogItemId(e.target.value)}
                      className="mt-1 block w-full rounded border border-slate-300 bg-white px-2.5 py-1.5"
                    >
                      {courses.map((c) => (
                        <option key={c.id} value={c.id}>
                          {c.externalId} — {c.titleEn}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div className="grid grid-cols-2 gap-3">
                    <div>
                      <label className="block font-semibold text-slate-700">Batch Code</label>
                      <input
                        required
                        value={batchCode}
                        onChange={(e) => setBatchCode(e.target.value)}
                        placeholder="TPAC-2026-B05"
                        className="mt-1 block w-full rounded border border-slate-300 px-2.5 py-1.5 font-mono"
                      />
                    </div>
                    <div>
                      <label className="block font-semibold text-slate-700">Location</label>
                      <input
                        required
                        value={location}
                        onChange={(e) => setLocation(e.target.value)}
                        className="mt-1 block w-full rounded border border-slate-300 px-2.5 py-1.5"
                      />
                    </div>
                  </div>

                  <div className="grid grid-cols-2 gap-3">
                    <div>
                      <label className="block font-semibold text-slate-700">Start Date</label>
                      <input
                        required
                        type="date"
                        value={startDate}
                        onChange={(e) => setStartDate(e.target.value)}
                        className="mt-1 block w-full rounded border border-slate-300 px-2.5 py-1.5"
                      />
                    </div>
                    <div>
                      <label className="block font-semibold text-slate-700">End Date</label>
                      <input
                        required
                        type="date"
                        value={endDate}
                        onChange={(e) => setEndDate(e.target.value)}
                        className="mt-1 block w-full rounded border border-slate-300 px-2.5 py-1.5"
                      />
                    </div>
                  </div>

                  <div className="grid grid-cols-2 gap-3">
                    <div>
                      <label className="block font-semibold text-slate-700">Seat Capacity</label>
                      <input
                        required
                        type="number"
                        min="1"
                        value={seatCapacity}
                        onChange={(e) => setSeatCapacity(e.target.value)}
                        className="mt-1 block w-full rounded border border-slate-300 px-2.5 py-1.5"
                      />
                    </div>
                    <div>
                      <label className="block font-semibold text-slate-700">Seats Booked</label>
                      <input
                        required
                        type="number"
                        min="0"
                        value={seatsBooked}
                        onChange={(e) => setSeatsBooked(e.target.value)}
                        className="mt-1 block w-full rounded border border-slate-300 px-2.5 py-1.5"
                      />
                    </div>
                  </div>

                  <button
                    type="submit"
                    disabled={busy || courses.length === 0}
                    className="w-full cursor-pointer rounded bg-blue-900 py-2 font-semibold text-white hover:bg-blue-950 disabled:opacity-50"
                  >
                    {busy ? "Scheduling..." : "Save TPAC Batch"}
                  </button>
                </form>
              )}
            </div>
          </div>
        </div>
      )}
    </>
  );
}
