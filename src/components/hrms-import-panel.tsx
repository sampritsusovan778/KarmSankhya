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
      <div className="rounded-lg border border-slate-200 bg-white p-4 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div role="group" aria-label="Import format" className="inline-flex rounded border border-slate-300 bg-slate-50 p-0.5 text-xs font-semibold">
            <button
              type="button"
              onClick={() => setFormat("csv")}
              className={`rounded px-3 py-1 ${format === "csv" ? "bg-blue-900 text-white" : "text-slate-700"}`}
            >
              CSV
            </button>
            <button
              type="button"
              onClick={() => setFormat("json")}
              className={`rounded px-3 py-1 ${format === "json" ? "bg-blue-900 text-white" : "text-slate-700"}`}
            >
              JSON
            </button>
          </div>

          <div className="flex gap-2">
            <button
              type="button"
              disabled={busy}
              onClick={() => callImport("preview")}
              className="rounded border border-slate-300 bg-white px-3 py-1.5 text-sm font-semibold text-slate-800 hover:bg-slate-100 disabled:opacity-60"
            >
              Dry-Run Preview
            </button>
            <button
              type="button"
              disabled={busy}
              onClick={() => callImport("commit")}
              className="rounded bg-blue-900 px-3 py-1.5 text-sm font-semibold text-white hover:bg-blue-950 disabled:opacity-60"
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
        <div className="overflow-x-auto rounded-lg border border-slate-200 bg-white">
          <table className="min-w-full divide-y divide-slate-200 text-left text-xs">
            <thead className="bg-slate-50 font-semibold uppercase tracking-wide text-slate-600">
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
