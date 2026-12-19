"use client";

import { useState, type FormEvent } from "react";

interface Citation {
  chunkId: string;
  citationLabel: string;
  competencyCode: string;
  excerpt: string;
  relevanceScore: number;
}

interface CopilotPayload {
  supported: boolean;
  answer: string;
  provider: string | null;
  retrievalMode?: "pgvector" | "lexical_unembedded" | "none";
  citations: Citation[];
}

export function CopilotPanel() {
  const [question, setQuestion] = useState(
    "What is required alongside primary cell suppression to prevent re-identification?"
  );
  const [result, setResult] = useState<CopilotPayload | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  async function onSubmit(event: FormEvent) {
    event.preventDefault();
    setBusy(true);
    setError(null);
    setResult(null);
    try {
      const res = await fetch("/api/copilot", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ question }),
      });
      const body = (await res.json()) as CopilotPayload & { error?: string };
      if (!res.ok) {
        setError(body.error ?? "Study Copilot returned an error.");
        return;
      }
      setResult(body);
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="space-y-6">
      <form onSubmit={onSubmit} className="space-y-3 rounded-lg border border-slate-200 bg-white p-5">
        <label htmlFor="copilot-q" className="block text-sm font-semibold text-slate-900">
          Ask strictly from APPROVED MoSPI / NSSTA materials
        </label>
        <textarea
          id="copilot-q"
          rows={3}
          value={question}
          onChange={(e) => setQuestion(e.target.value)}
          className="block w-full rounded border border-slate-300 bg-slate-50 p-3 text-sm text-slate-900"
        />
        <div className="flex items-center justify-between gap-4">
          <p className="text-xs text-slate-500">
            Fail-closed policy: queries with no matching approved chunk are refused; unconfigured
            LLM providers return an explicit error rather than fabricated text.
          </p>
          <button
            type="submit"
            disabled={busy || question.trim().length < 5}
            className="whitespace-nowrap rounded bg-blue-900 px-4 py-2 text-sm font-semibold text-white hover:bg-blue-950 disabled:opacity-60"
          >
            {busy ? "Querying..." : "Ask Copilot"}
          </button>
        </div>
      </form>

      {error && (
        <div role="alert" className="rounded-lg border border-amber-300 bg-amber-50 p-4 text-sm text-amber-950">
          <p className="font-semibold">Fail-closed response</p>
          <p className="mt-1">{error}</p>
        </div>
      )}

      {result && (
        <div className="space-y-4 rounded-lg border border-slate-200 bg-white p-5">
          <div className="flex items-center justify-between gap-2">
            <span
              className={`rounded border px-2 py-0.5 text-xs font-semibold ${
                result.supported
                  ? "border-emerald-200 bg-emerald-50 text-emerald-900"
                  : "border-amber-200 bg-amber-50 text-amber-900"
              }`}
            >
              {result.supported ? "GROUNDED IN APPROVED SOURCES" : "INSUFFICIENT APPROVED EVIDENCE"}
            </span>
            <div className="flex items-center gap-2 font-mono text-xs text-slate-500">
              {result.retrievalMode && <span>Mode: {result.retrievalMode}</span>}
              {result.provider && <span>· Provider: {result.provider}</span>}
            </div>
          </div>

          <p className="text-sm leading-relaxed text-slate-900">{result.answer}</p>

          {result.citations.length > 0 && (
            <div className="space-y-2 border-t border-slate-100 pt-3">
              <h2 className="text-xs font-semibold uppercase tracking-wide text-slate-600">
                Provenance Citations
              </h2>
              {result.citations.map((c) => (
                <blockquote
                  key={c.chunkId}
                  className="rounded border-l-2 border-blue-900 bg-slate-50 p-3 text-xs text-slate-700"
                >
                  <p className="font-semibold text-slate-900">
                    {c.citationLabel} · {c.competencyCode} (score {c.relevanceScore})
                  </p>
                  <p className="mt-1">{c.excerpt}</p>
                </blockquote>
              ))}
            </div>
          )}
        </div>
      )}
    </div>
  );
}
