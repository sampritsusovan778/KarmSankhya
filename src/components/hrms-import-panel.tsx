"use client";

import { useState } from "react";

interface PreviewRow {
  rowNumber: number;
  raw: Record<string, string>;
  errors: string[];
}

interface PreviewResponse {
  totalRows: number;
  validCount: number;
  errorCount: number;
  rows: PreviewRow[];
}

const SAMPLE_CSV = [
  "employeeCode,email,fullName,designation,cadre,divisionCode,competencyCode,baselineLevel",
  "MOSPI-OFF-101,kavita.nair@mospi.gov.in,Kavita Nair,Deputy Director,ISS,NAD,STAT-201,3",
  "MOSPI-OFF-102,suresh.verma@mospi.gov.in,Suresh Verma,Statistical Officer,SSS,SDRD,TECH-101,2",
].join("\n");

export function HrmsImportPanel() {
  const [format, setFormat] = useState<"csv" | "json">("csv");
  const [content, setContent] = useState(SAMPLE_CSV);
  const [preview, setPreview] = useState<PreviewResponse | null>(null);
  const [message, setMessage] = useState<{ kind: "ok" | "err"; text: string } | null>(null);
  const [busy, setBusy] = useState(false);

  async function callImport(action: "preview" | "commit") {
    setBusy(true);
    setMessage(null);
    try {
      const payload =
        format === "csv"
          ? { format: "csv", action, content }
          : { format: "json", action, records: JSON.parse(content) as unknown[] };

      const res = await fetch("/api/competencies/import", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const body = (await res.json()) as PreviewResponse & {
        error?: string;
        usersUpserted?: number;
        evidenceAppended?: number;
      };

      if (!res.ok) {
        setMessage({ kind: "err", text: body.error ?? "Import request failed." });
        return;
      }

      if (action === "preview") {
        setPreview(body);
        setMessage({
          kind: "ok",
          text: `Dry-run validated: ${body.validCount} valid, ${body.errorCount} with errors.`,
        });
      } else {
        setMessage({
          kind: "ok",
          text: `Committed ${body.usersUpserted ?? 0} profiles and ${body.evidenceAppended ?? 0} baseline evidence entries (audited).`,
        });
      }
    } catch (err) {
      setMessage({
        kind: "err",
        text: err instanceof Error ? err.message : "Invalid input format.",
      });
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="space-y-4">
      <div className="space-y-4 rounded-2xl border border-[#D7DCE2] bg-white p-5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div role="group" aria-label="Import format" className="inline-flex rounded-full border border-[#D7DCE2] bg-[#F7F8FA] p-0.5 font-mono text-xs font-semibold">
            <button
              type="button"
              onClick={() => setFormat("csv")}
              className={`cursor-pointer rounded-full px-3.5 py-1 ${format === "csv" ? "bg-[#0F1115] text-white" : "text-[#646B75]"}`}
            >
              CSV
            </button>
            <button
              type="button"
              onClick={() => setFormat("json")}
              className={`cursor-pointer rounded-full px-3.5 py-1 ${format === "json" ? "bg-[#0F1115] text-white" : "text-[#646B75]"}`}
            >
              JSON
            </button>
          </div>

          <div className="flex gap-2">
            <button
              type="button"
              disabled={busy}
              onClick={() => callImport("preview")}
              className="cursor-pointer rounded-full border border-[#0F1115] bg-white px-4 py-1.5 text-xs font-semibold text-[#0F1115] hover:bg-[#F7F8FA] disabled:opacity-60"
            >
              Dry-Run Preview
            </button>
            <button
              type="button"
              disabled={busy}
              onClick={() => callImport("commit")}
              className="sk-btn-hot cursor-pointer px-4 py-1.5 text-xs"
            >
              Commit Valid Rows
            </button>
          </div>
        </div>

        <label htmlFor="hrms-payload" className="block text-xs font-semibold text-slate-700">
          HRMS {format.toUpperCase()} Payload
        </label>
        <textarea
          id="hrms-payload"
          rows={8}
          value={content}
          onChange={(e) => setContent(e.target.value)}
          className="block w-full rounded border border-slate-300 bg-slate-50 p-3 font-mono text-xs text-slate-900"
        />

        {message && (
          <div
            role={message.kind === "err" ? "alert" : "status"}
            className={`rounded border px-3 py-2 text-xs font-medium ${
              message.kind === "err"
                ? "border-red-300 bg-red-50 text-red-800"
                : "border-emerald-300 bg-emerald-50 text-emerald-900"
            }`}
          >
            {message.text}
          </div>
        )}
      </div>

      {preview && (
        <div className="overflow-x-auto rounded-2xl border border-[#D7DCE2] bg-white">
          <table className="min-w-full divide-y divide-[#E2E6EC] text-left text-xs">
            <thead className="sticky top-0 bg-[#F7F8FA] font-mono text-[10px] font-semibold uppercase tracking-wider text-[#646B75]">
              <tr>
                <th scope="col" className="px-3 py-2">Row</th>
                <th scope="col" className="px-3 py-2">Employee</th>
                <th scope="col" className="px-3 py-2">Email</th>
                <th scope="col" className="px-3 py-2">Scope</th>
                <th scope="col" className="px-3 py-2">Validation</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {preview.rows.map((row) => (
                <tr key={row.rowNumber}>
                  <td className="px-3 py-2 font-mono">{row.rowNumber}</td>
                  <td className="px-3 py-2">{row.raw.employeeCode ?? "—"}</td>
                  <td className="px-3 py-2">{row.raw.email ?? "—"}</td>
                  <td className="px-3 py-2">
                    {row.raw.divisionCode ?? "—"} / {row.raw.cadre ?? "—"}
                  </td>
                  <td className="px-3 py-2">
                    {row.errors.length === 0 ? (
                      <span className="rounded border border-emerald-200 bg-emerald-50 px-2 py-0.5 font-semibold text-emerald-900">
                        VALID
                      </span>
                    ) : (
                      <span className="text-red-800">{row.errors.join("; ")}</span>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
