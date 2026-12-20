"use client";

import { useRouter } from "next/navigation";
import { useRef, useState, type FormEvent } from "react";

interface CompetencyOption {
  id: string;
  code: string;
  nameEn: string;
}

interface MaterialView {
  id: string;
  title: string;
  fileName: string;
  sourceType: string;
  status: string;
  chunkCount: number;
  competencyCode: string;
  chunks: Array<{ id: string; chunkIndex: number; content: string }>;
}

const BLOOMS_LEVELS = [
  "REMEMBER",
  "UNDERSTAND",
  "APPLY",
  "ANALYZE",
  "EVALUATE",
  "CREATE",
] as const;

export function TrainerMaterialPanel({
  competencies,
  materials,
}: {
  competencies: CompetencyOption[];
  materials: MaterialView[];
}) {
  const router = useRouter();
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const [title, setTitle] = useState("");
  const [competencyId, setCompetencyId] = useState(competencies[0]?.id ?? "");
  const [sourceType, setSourceType] = useState<"PDF" | "DOCX" | "PPTX" | "TRANSCRIPT">("PDF");
  const [file, setFile] = useState<File | null>(null);
  const [rawText, setRawText] = useState("");
  const [selectedChunkByMaterial, setSelectedChunkByMaterial] = useState<Record<string, string>>({});
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState<{ kind: "ok" | "err"; text: string } | null>(null);

  // Manual Draft MCQ Authoring state
  const firstChunkMaterial = materials.find((m) => m.chunks.length > 0);
  const [manualChunkId, setManualChunkId] = useState(
    firstChunkMaterial?.chunks[0]?.id ?? ""
  );
  const [manualCompetencyId, setManualCompetencyId] = useState(competencies[0]?.id ?? "");
  const [manualBlooms, setManualBlooms] = useState<(typeof BLOOMS_LEVELS)[number]>("UNDERSTAND");
  const [manualStem, setManualStem] = useState("");
  const [manualOptions, setManualOptions] = useState<string[]>(["", "", "", ""]);
  const [manualCorrectIndex, setManualCorrectIndex] = useState(0);
  const [manualExplanations, setManualExplanations] = useState<string[]>(["", "", "", ""]);
  const [manualReviewNote, setManualReviewNote] = useState("");

  async function onUpload(event: FormEvent) {
    event.preventDefault();
    setBusy(true);
    setNotice(null);
    try {
      const formData = new FormData();
      formData.set("title", title.trim());
      formData.set("competencyId", competencyId);
      formData.set("sourceType", sourceType);
      if (file) {
        formData.set("file", file);
      } else {
        formData.set("content", rawText);
        formData.set(
          "fileName",
          `${title.trim().toLowerCase().replace(/\s+/g, "-") || "transcript"}.txt`
        );
      }

      const res = await fetch("/api/assessments/materials", {
        method: "POST",
        body: formData,
      });
      const body = (await res.json()) as { error?: string; material?: { chunkCount: number } };
      if (!res.ok) {
        setNotice({ kind: "err", text: body.error ?? "Upload failed." });
        return;
      }
      setTitle("");
      setFile(null);
      setRawText("");
      if (fileInputRef.current) {
        fileInputRef.current.value = "";
      }
      setNotice({
        kind: "ok",
        text: `Ingested material into ${body.material?.chunkCount ?? 0} provenance chunks (PENDING approval).`,
      });
      router.refresh();
    } finally {
      setBusy(false);
    }
  }

  async function approveMaterial(materialId: string) {
    setBusy(true);
    setNotice(null);
    try {
      const res = await fetch("/api/assessments/materials", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ materialId }),
      });
      const body = (await res.json()) as { error?: string };
      if (!res.ok) {
        setNotice({ kind: "err", text: body.error ?? "Approval failed." });
        return;
      }
      setNotice({ kind: "ok", text: "Material APPROVED for Learning Library & assessments." });
      router.refresh();
    } finally {
      setBusy(false);
    }
  }

  async function generateMcqs(materialId: string, chunkId: string) {
    setBusy(true);
    setNotice(null);
    try {
      const res = await fetch("/api/assessments/generate", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ materialId, chunkId, count: 2 }),
      });
      const body = (await res.json()) as { error?: string; provider?: string; items?: unknown[] };
      if (!res.ok) {
        setNotice({ kind: "err", text: body.error ?? "MCQ generation failed closed." });
        return;
      }
      setNotice({
        kind: "ok",
        text: `Generated ${body.items?.length ?? 0} DRAFT MCQ(s) via ${body.provider ?? "LLM"}. Open SME Review Queue to approve.`,
      });
      router.refresh();
    } finally {
      setBusy(false);
    }
  }

  async function onCreateManualMcq(event: FormEvent) {
    event.preventDefault();
    setBusy(true);
    setNotice(null);
    try {
      const res = await fetch("/api/assessments/questions", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          sourceChunkId: manualChunkId,
          competencyId: manualCompetencyId,
          stem: manualStem.trim(),
          options: manualOptions.map((o) => o.trim()),
          correctIndex: manualCorrectIndex,
          explanations: manualExplanations.map((e) => e.trim()),
          bloomsLevel: manualBlooms,
          reviewNote: manualReviewNote.trim() || undefined,
        }),
      });
      const body = (await res.json()) as { error?: string };
      if (!res.ok) {
        setNotice({ kind: "err", text: body.error ?? "Failed to author manual MCQ." });
        return;
      }
      setManualStem("");
      setManualOptions(["", "", "", ""]);
      setManualExplanations(["", "", "", ""]);
      setManualCorrectIndex(0);
      setManualReviewNote("");
      setNotice({
        kind: "ok",
        text: "Manual DRAFT MCQ saved with source provenance. Open SME Review & Integrity Queue to approve.",
      });
      router.refresh();
    } finally {
      setBusy(false);
    }
  }

  const allChunks = materials.flatMap((m) =>
    m.chunks.map((c) => ({
      id: c.id,
      label: `${m.competencyCode} · ${m.title} — Chunk ${c.chunkIndex + 1}`,
    }))
  );

  const manualReady =
    manualChunkId.length > 0 &&
    manualCompetencyId.length > 0 &&
    manualStem.trim().length >= 10 &&
    manualOptions.every((o) => o.trim().length > 0) &&
    manualExplanations.every((e) => e.trim().length >= 5);

  return (
    <div className="space-y-6">
      <form
        onSubmit={onUpload}
        className="grid grid-cols-1 gap-4 rounded-2xl border border-[#D7DCE2] bg-white p-6 md:grid-cols-6"
      >
        <h2 className="font-serif text-xl font-normal text-[#0F1115] md:col-span-6">
          Upload Training Material (PDF / DOCX / PPTX / Transcript)
        </h2>

        <div className="md:col-span-3">
          <label htmlFor="mat-title" className="block text-xs font-semibold text-slate-700">
            Material Title
          </label>
          <input
            id="mat-title"
            required
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            placeholder="e.g., PLFS Sampling Guidelines 2026"
            className="mt-1 block w-full rounded border border-slate-300 px-2.5 py-1.5 text-sm"
          />
        </div>

        <div className="md:col-span-2">
          <label htmlFor="mat-comp" className="block text-xs font-semibold text-slate-700">
            FRAC Competency
          </label>
          <select
            id="mat-comp"
            value={competencyId}
            onChange={(e) => setCompetencyId(e.target.value)}
            className="mt-1 block w-full rounded border border-slate-300 bg-white px-2.5 py-1.5 text-sm"
          >
            {competencies.map((c) => (
              <option key={c.id} value={c.id}>
                {c.code} — {c.nameEn}
              </option>
            ))}
          </select>
        </div>

        <div>
          <label htmlFor="mat-type" className="block text-xs font-semibold text-slate-700">
            Source Type
          </label>
          <select
            id="mat-type"
            value={sourceType}
            onChange={(e) => {
              const v = e.target.value;
              setSourceType(
                v === "DOCX" || v === "PPTX" || v === "TRANSCRIPT" ? v : "PDF"
              );
            }}
            className="mt-1 block w-full rounded border border-slate-300 bg-white px-2.5 py-1.5 text-sm"
          >
            <option value="PDF">PDF</option>
            <option value="DOCX">DOCX</option>
            <option value="PPTX">PPTX</option>
            <option value="TRANSCRIPT">Transcript</option>
          </select>
        </div>

        <div className="rounded-xl border border-dashed border-[#D7DCE2] bg-[#F7F8FA] p-3.5 md:col-span-3">
          <label htmlFor="mat-file" className="block font-mono text-[10px] font-semibold uppercase tracking-wider text-[#646B75]">
            Binary File (.pdf, .docx, .pptx, .txt, .vtt)
          </label>
          <input
            ref={fileInputRef}
            id="mat-file"
            type="file"
            accept=".pdf,.docx,.pptx,.txt,.vtt"
            onChange={(e) => setFile(e.target.files?.[0] ?? null)}
            className="mt-2 block w-full text-xs text-[#2A2E35]"
          />
        </div>

        <div className="md:col-span-3">
          <label htmlFor="mat-text" className="block text-xs font-semibold text-slate-700">
            Or Paste Transcript / Text (if no file selected)
          </label>
          <textarea
            id="mat-text"
            rows={2}
            value={rawText}
            onChange={(e) => setRawText(e.target.value)}
            placeholder="[00:15] Paste transcript or excerpt text..."
            className="mt-1 block w-full rounded border border-slate-300 bg-slate-50 px-2.5 py-1.5 text-xs"
          />
        </div>

        <div className="flex justify-end md:col-span-6">
          <button
            type="submit"
            disabled={busy || (!file && rawText.trim().length < 40)}
            className="sk-btn-hot cursor-pointer px-5 py-2 text-xs"
          >
            {busy ? "Processing..." : "Upload & Parse Chunks"}
          </button>
        </div>
      </form>

      {/* Collapsible Manual Draft MCQ Authoring Form */}
      <details className="rounded-2xl border border-[#D7DCE2] bg-white">
        <summary className="cursor-pointer px-5 py-3.5 text-sm font-bold text-slate-900 hover:bg-slate-50">
          Author Manual Draft MCQ (works without LLM provider)
        </summary>
        <form onSubmit={onCreateManualMcq} className="space-y-3 border-t border-slate-200 p-5">
          {allChunks.length === 0 ? (
            <p className="text-xs text-slate-600">
              Upload at least one training material first so every manual MCQ links to a real
              provenance chunk.
            </p>
          ) : (
            <>
              <div className="grid grid-cols-1 gap-3 md:grid-cols-3">
                <div>
                  <label
                    htmlFor="manual-chunk"
                    className="block text-xs font-semibold text-slate-700"
                  >
                    Source Provenance Chunk
                  </label>
                  <select
                    id="manual-chunk"
                    value={manualChunkId}
                    onChange={(e) => setManualChunkId(e.target.value)}
                    className="mt-1 block w-full rounded border border-slate-300 bg-white px-2.5 py-1.5 text-xs"
                  >
                    {allChunks.map((ch) => (
                      <option key={ch.id} value={ch.id}>
                        {ch.label}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label
                    htmlFor="manual-comp"
                    className="block text-xs font-semibold text-slate-700"
                  >
                    Competency
                  </label>
                  <select
                    id="manual-comp"
                    value={manualCompetencyId}
                    onChange={(e) => setManualCompetencyId(e.target.value)}
                    className="mt-1 block w-full rounded border border-slate-300 bg-white px-2.5 py-1.5 text-xs"
                  >
                    {competencies.map((c) => (
                      <option key={c.id} value={c.id}>
                        {c.code} — {c.nameEn}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label
                    htmlFor="manual-blooms"
                    className="block text-xs font-semibold text-slate-700"
                  >
                    Bloom&apos;s Level
                  </label>
                  <select
                    id="manual-blooms"
                    value={manualBlooms}
                    onChange={(e) => {
                      const val = BLOOMS_LEVELS.find((b) => b === e.target.value);
                      if (val) setManualBlooms(val);
                    }}
                    className="mt-1 block w-full rounded border border-slate-300 bg-white px-2.5 py-1.5 text-xs"
                  >
                    {BLOOMS_LEVELS.map((lvl) => (
                      <option key={lvl} value={lvl}>
                        {lvl}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div>
                <label
                  htmlFor="manual-stem"
                  className="block text-xs font-semibold text-slate-700"
                >
                  Question Stem (min 10 characters)
                </label>
                <textarea
                  id="manual-stem"
                  rows={2}
                  value={manualStem}
                  onChange={(e) => setManualStem(e.target.value)}
                  placeholder="Write a concise, unambiguous assessment question..."
                  className="mt-1 block w-full rounded border border-slate-300 px-2.5 py-1.5 text-sm"
                />
              </div>

              <div className="grid grid-cols-1 gap-2 md:grid-cols-2">
                {[0, 1, 2, 3].map((idx) => (
                  <div
                    key={idx}
                    className={`space-y-1.5 rounded border p-2.5 ${
                      manualCorrectIndex === idx
                        ? "border-emerald-300 bg-emerald-50/50"
                        : "border-slate-200 bg-slate-50"
                    }`}
                  >
                    <label className="flex items-center gap-2 text-[11px] font-semibold text-slate-700">
                      <input
                        type="radio"
                        name="manual-correct"
                        checked={manualCorrectIndex === idx}
                        onChange={() => setManualCorrectIndex(idx)}
                      />
                      Option {String.fromCharCode(65 + idx)}
                      {manualCorrectIndex === idx ? " (Correct)" : ""}
                    </label>
                    <input
                      type="text"
                      value={manualOptions[idx] ?? ""}
                      onChange={(e) => {
                        const next = [...manualOptions];
                        next[idx] = e.target.value;
                        setManualOptions(next);
                      }}
                      placeholder={`Answer choice ${String.fromCharCode(65 + idx)}`}
                      className="block w-full rounded border border-slate-300 bg-white px-2 py-1 text-xs"
                    />
                    <input
                      type="text"
                      value={manualExplanations[idx] ?? ""}
                      onChange={(e) => {
                        const next = [...manualExplanations];
                        next[idx] = e.target.value;
                        setManualExplanations(next);
                      }}
                      placeholder="Explanation (min 5 characters)"
                      className="block w-full rounded border border-slate-200 bg-white px-2 py-1 text-[11px]"
                    />
                  </div>
                ))}
              </div>

              <div className="flex flex-wrap items-end justify-between gap-3">
                <div className="min-w-60 flex-1">
                  <label
                    htmlFor="manual-note"
                    className="block text-xs font-semibold text-slate-700"
                  >
                    SME Review Note (optional)
                  </label>
                  <input
                    id="manual-note"
                    type="text"
                    value={manualReviewNote}
                    onChange={(e) => setManualReviewNote(e.target.value)}
                    placeholder="Source section or SME rationale"
                    className="mt-1 block w-full rounded border border-slate-300 px-2.5 py-1.5 text-xs"
                  />
                </div>
                <button
                  type="submit"
                  disabled={busy || !manualReady}
                  className="cursor-pointer rounded bg-blue-900 px-4 py-2 text-xs font-semibold text-white hover:bg-blue-950 disabled:opacity-50"
                >
                  Save Manual Draft MCQ
                </button>
              </div>
            </>
          )}
        </form>
      </details>

      {notice && (
        <div
          role={notice.kind === "err" ? "alert" : "status"}
          className={`rounded border px-3 py-2 text-xs font-medium ${
            notice.kind === "err"
              ? "border-amber-300 bg-amber-50 text-amber-950"
              : "border-emerald-300 bg-emerald-50 text-emerald-900"
          }`}
        >
          {notice.text}
        </div>
      )}

      <div className="space-y-3">
        {materials.map((mat) => {
          const selectedId =
            selectedChunkByMaterial[mat.id] ?? mat.chunks[0]?.id ?? "";
          const selectedChunk = mat.chunks.find((c) => c.id === selectedId);

          return (
            <div key={mat.id} className="space-y-3 rounded-lg border border-slate-200 bg-white p-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="text-xs">
                  <span className="font-mono font-semibold text-blue-900">
                    {mat.competencyCode} · {mat.sourceType}
                  </span>{" "}
                  <strong className="text-sm text-slate-900">{mat.title}</strong> ({mat.chunkCount}{" "}
                  chunks)
                </div>
                <div className="flex gap-2">
                  {mat.status === "PENDING" && (
                    <button
                      type="button"
                      disabled={busy}
                      onClick={() => approveMaterial(mat.id)}
                      className="cursor-pointer rounded bg-emerald-700 px-3 py-1 text-xs font-semibold text-white hover:bg-emerald-800 disabled:opacity-60"
                    >
                      Approve Material
                    </button>
                  )}
                </div>
              </div>

              {mat.chunks.length > 0 && (
                <div className="space-y-2 rounded border border-slate-200 bg-slate-50 p-3">
                  <div className="flex flex-wrap items-end gap-2">
                    <div className="min-w-48 flex-1">
                      <label
                        htmlFor={`chunk-select-${mat.id}`}
                        className="block text-[11px] font-semibold uppercase tracking-wide text-slate-600"
                      >
                        Source Chunk for MCQ Generation
                      </label>
                      <select
                        id={`chunk-select-${mat.id}`}
                        value={selectedId}
                        onChange={(e) =>
                          setSelectedChunkByMaterial((prev) => ({
                            ...prev,
                            [mat.id]: e.target.value,
                          }))
                        }
                        className="mt-1 block w-full rounded border border-slate-300 bg-white px-2.5 py-1.5 text-xs"
                      >
                        {mat.chunks.map((chunk) => (
                          <option key={chunk.id} value={chunk.id}>
                            Chunk {chunk.chunkIndex + 1} — {chunk.content.slice(0, 60)}...
                          </option>
                        ))}
                      </select>
                    </div>
                    <button
                      type="button"
                      disabled={busy || !selectedId}
                      onClick={() => generateMcqs(mat.id, selectedId)}
                      className="cursor-pointer rounded bg-blue-900 px-3 py-1.5 text-xs font-semibold text-white hover:bg-blue-950 disabled:opacity-60"
                    >
                      Generate Draft MCQs
                    </button>
                  </div>
                  {selectedChunk && (
                    <p className="line-clamp-3 border-l-2 border-blue-900 pl-2.5 text-xs text-slate-700">
                      {selectedChunk.content}
                    </p>
                  )}
                </div>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
}
