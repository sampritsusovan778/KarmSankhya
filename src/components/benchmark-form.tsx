"use client";

import { useRouter } from "next/navigation";
import { useState, type FormEvent } from "react";

interface CompetencyOption {
  id: string;
  code: string;
  nameEn: string;
}

export function BenchmarkForm({ competencies }: { competencies: CompetencyOption[] }) {
  const router = useRouter();
  const [designation, setDesignation] = useState("Deputy Director");
  const [cadre, setCadre] = useState("ISS");
  const [divisionCode, setDivisionCode] = useState("");
  const [kind, setKind] = useState<"CURRENT_ROLE" | "CAREER_PROGRESSION" | "DIVISIONAL_MANDATE">("CURRENT_ROLE");
  const [competencyId, setCompetencyId] = useState(competencies[0]?.id ?? "");
  const [targetLevel, setTargetLevel] = useState(3);
  const [status, setStatus] = useState<{ kind: "ok" | "err"; text: string } | null>(null);
  const [busy, setBusy] = useState(false);

  async function onSubmit(event: FormEvent) {
    event.preventDefault();
    setBusy(true);
    setStatus(null);
    try {
      const res = await fetch("/api/competencies/benchmarks", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          designation,
          cadre,
          divisionCode: divisionCode.trim() ? divisionCode.trim().toUpperCase() : null,
          kind,
          competencyId,
          targetLevel,
          isMandatory: true,
        }),
      });
      const body = (await res.json()) as { error?: string };
      if (!res.ok) {
        setStatus({ kind: "err", text: body.error ?? "Failed to save benchmark." });
        return;
      }
      setStatus({ kind: "ok", text: "Role benchmark saved and audited." });
      router.refresh();
    } finally {
      setBusy(false);
    }
  }

  return (
    <form onSubmit={onSubmit} className="grid grid-cols-1 gap-3 rounded-lg border border-slate-200 bg-white p-4 md:grid-cols-6">
      <div className="md:col-span-2">
        <label htmlFor="bm-desig" className="block text-xs font-semibold text-slate-700">Designation</label>
        <input
          id="bm-desig"
          value={designation}
          onChange={(e) => setDesignation(e.target.value)}
          className="mt-1 block w-full rounded border border-slate-300 px-2.5 py-1.5 text-sm"
        />
      </div>
      <div>
        <label htmlFor="bm-cadre" className="block text-xs font-semibold text-slate-700">Cadre</label>
        <input
          id="bm-cadre"
          value={cadre}
          onChange={(e) => setCadre(e.target.value)}
          className="mt-1 block w-full rounded border border-slate-300 px-2.5 py-1.5 text-sm"
        />
      </div>
      <div>
        <label htmlFor="bm-div" className="block text-xs font-semibold text-slate-700">Division (optional)</label>
        <input
          id="bm-div"
          placeholder="ALL"
          value={divisionCode}
          onChange={(e) => setDivisionCode(e.target.value)}
          className="mt-1 block w-full rounded border border-slate-300 px-2.5 py-1.5 text-sm"
        />
      </div>
      <div className="md:col-span-2">
        <label htmlFor="bm-kind" className="block text-xs font-semibold text-slate-700">Lens</label>
        <select
          id="bm-kind"
          value={kind}
          onChange={(e) =>
            setKind(
              e.target.value === "CAREER_PROGRESSION"
                ? "CAREER_PROGRESSION"
                : e.target.value === "DIVISIONAL_MANDATE"
                  ? "DIVISIONAL_MANDATE"
                  : "CURRENT_ROLE"
            )
          }
          className="mt-1 block w-full rounded border border-slate-300 bg-white px-2.5 py-1.5 text-sm"
        >
          <option value="CURRENT_ROLE">Current Role</option>
          <option value="CAREER_PROGRESSION">Career Progression</option>
          <option value="DIVISIONAL_MANDATE">Divisional Mandate</option>
        </select>
      </div>

      <div className="md:col-span-4">
        <label htmlFor="bm-comp" className="block text-xs font-semibold text-slate-700">Competency</label>
        <select
          id="bm-comp"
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
        <label htmlFor="bm-level" className="block text-xs font-semibold text-slate-700">Target Level</label>
        <select
          id="bm-level"
          value={targetLevel}
          onChange={(e) => setTargetLevel(Number(e.target.value))}
          className="mt-1 block w-full rounded border border-slate-300 bg-white px-2.5 py-1.5 text-sm"
        >
          {[1, 2, 3, 4, 5].map((lv) => (
            <option key={lv} value={lv}>L{lv}</option>
          ))}
        </select>
      </div>
      <div className="flex items-end">
        <button
          type="submit"
          disabled={busy}
          className="w-full rounded bg-blue-900 px-3 py-1.5 text-sm font-semibold text-white hover:bg-blue-950 disabled:opacity-60"
        >
          Save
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
          {status.text}
        </div>
      )}
    </form>
  );
}
