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

  return (
    <div className="space-y-6">
      <form
        onSubmit={onUpload}
        className="grid grid-cols-1 gap-3 rounded-lg border border-slate-200 bg-white p-5 md:grid-cols-6"
      >
        <h2 className="md:col-span-6 text-base font-bold text-slate-900">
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

        <div className="md:col-span-3">
          <label htmlFor="mat-file" className="block text-xs font-semibold text-slate-700">
            Binary File (.pdf, .docx, .pptx, .txt, .vtt)
          </label>
          <input
            ref={fileInputRef}
            id="mat-file"
            type="file"
            accept=".pdf,.docx,.pptx,.txt,.vtt"
            onChange={(e) => setFile(e.target.files?.[0] ?? null)}
            className="mt-1 block w-full text-xs text-slate-700"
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

        <div className="md:col-span-6 flex justify-end">
          <button
            type="submit"
            disabled={busy || (!file && rawText.trim().length < 40)}
            className="rounded bg-blue-900 px-4 py-2 text-sm font-semibold text-white hover:bg-blue-950 disabled:opacity-50"
          >
            {busy ? "Processing..." : "Upload & Parse Chunks"}
          </button>
        </div>
      </form>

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
            <div key={mat.id} className="rounded-lg border border-slate-200 bg-white p-4 space-y-3">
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
                      className="rounded bg-emerald-700 px-3 py-1 text-xs font-semibold text-white hover:bg-emerald-800 disabled:opacity-60"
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
                      className="rounded bg-blue-900 px-3 py-1.5 text-xs font-semibold text-white hover:bg-blue-950 disabled:opacity-60"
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
