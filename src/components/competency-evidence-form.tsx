"use client";

import { useRouter } from "next/navigation";
import { useState, type FormEvent } from "react";

interface CompetencyOption {
  id: string;
  code: string;
  nameEn: string;
}

interface OfficialOption {
  id: string;
  fullName: string;
  employeeCode: string;
  divisionCode: string;
}

export function CompetencyEvidenceForm({
  role,
  competencies,
  officials,
}: {
  role: "TRAINER" | "ADMIN";
  competencies: CompetencyOption[];
  officials: OfficialOption[];
}) {
  const router = useRouter();
  const [userId, setUserId] = useState(officials[0]?.id ?? "");
  const [competencyId, setCompetencyId] = useState(competencies[0]?.id ?? "");
  const [source, setSource] = useState<"SUPERVISOR_ENDORSEMENT" | "MANUAL_OVERRIDE">(
    "SUPERVISOR_ENDORSEMENT"
  );
  const [level, setLevel] = useState(3);
  const [notes, setNotes] = useState("");
  const [status, setStatus] = useState<{ kind: "ok" | "err"; message: string } | null>(null);
  const [busy, setBusy] = useState(false);

  async function onSubmit(event: FormEvent) {
    event.preventDefault();
    setStatus(null);
    setBusy(true);
    try {
      const res = await fetch("/api/competencies/evidence", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          userId,
          competencyId,
          source,
          level,
          notes: notes.trim() || undefined,
        }),
      });
      const body = (await res.json()) as { error?: string };
      if (!res.ok) {
        setStatus({ kind: "err", message: body.error ?? "Failed to append evidence." });
        return;
      }
      setNotes("");
      setStatus({ kind: "ok", message: "Evidence appended to immutable ledger and audited." });
      router.refresh();
    } catch {
      setStatus({ kind: "err", message: "Network error while appending evidence." });
    } finally {
      setBusy(false);
    }
  }

  return (
    <form onSubmit={onSubmit} className="grid grid-cols-1 gap-3 rounded-lg border border-slate-200 bg-white p-4 md:grid-cols-6">
      <div className="md:col-span-2">
        <label htmlFor="ev-official" className="block text-xs font-semibold text-slate-700">
          Official
        </label>
        <select
          id="ev-official"
          value={userId}
          onChange={(e) => setUserId(e.target.value)}
          className="mt-1 block w-full rounded border border-slate-300 bg-white px-2.5 py-1.5 text-sm"
        >
          {officials.map((o) => (
            <option key={o.id} value={o.id}>
              {o.fullName} ({o.divisionCode})
            </option>
          ))}
        </select>
      </div>

      <div className="md:col-span-2">
        <label htmlFor="ev-comp" className="block text-xs font-semibold text-slate-700">
          Competency
        </label>
        <select
          id="ev-comp"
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
        <label htmlFor="ev-source" className="block text-xs font-semibold text-slate-700">
          Source
        </label>
        <select
          id="ev-source"
          value={source}
          onChange={(e) =>
            setSource(
              e.target.value === "MANUAL_OVERRIDE"
                ? "MANUAL_OVERRIDE"
                : "SUPERVISOR_ENDORSEMENT"
            )
          }
          className="mt-1 block w-full rounded border border-slate-300 bg-white px-2.5 py-1.5 text-sm"
        >
          <option value="SUPERVISOR_ENDORSEMENT">Supervisor Endorsement</option>
          {role === "ADMIN" && <option value="MANUAL_OVERRIDE">Manual Override</option>}
        </select>
      </div>

      <div>
        <label htmlFor="ev-level" className="block text-xs font-semibold text-slate-700">
          Level (1–5)
        </label>
        <select
          id="ev-level"
          value={level}
          onChange={(e) => setLevel(Number(e.target.value))}
          className="mt-1 block w-full rounded border border-slate-300 bg-white px-2.5 py-1.5 text-sm"
        >
          {[1, 2, 3, 4, 5].map((lv) => (
            <option key={lv} value={lv}>
              L{lv}
            </option>
          ))}
        </select>
      </div>

      <div className="md:col-span-5">
        <label htmlFor="ev-notes" className="block text-xs font-semibold text-slate-700">
          Justification / Audit Note
        </label>
        <input
          id="ev-notes"
          type="text"
          value={notes}
          onChange={(e) => setNotes(e.target.value)}
          placeholder="Cite review committee, field work, or verification basis"
          className="mt-1 block w-full rounded border border-slate-300 bg-white px-2.5 py-1.5 text-sm"
        />
      </div>

      <div className="flex items-end">
        <button
          type="submit"
          disabled={busy || !userId || !competencyId}
          className="w-full rounded bg-blue-900 px-3 py-1.5 text-sm font-semibold text-white hover:bg-blue-950 disabled:opacity-60"
        >
          {busy ? "Saving..." : "Append"}
        </button>
      </div>

      {status && (
        <div
          role={status.kind === "err" ? "alert" : "status"}
          className={`md:col-span-6 rounded border px-3 py-2 text-xs font-medium ${
            status.kind === "err"
              ? "border-red-300 bg-red-50 text-red-800"
              : "border-emerald-300 bg-emerald-50 text-emerald-900"
          }`}
        >
          {status.message}
        </div>
      )}
    </form>
  );
}
