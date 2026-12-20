"use client";

import { useRouter } from "next/navigation";
import { useState, type FormEvent } from "react";
import { Download } from "lucide-react";

const AUDIT_ACTIONS = [
  "AUTH_LOGIN",
  "AUTH_LOGOUT",
  "AUTH_LOGIN_FAILED",
  "ROLE_CHANGED",
  "SCOPE_CHANGED",
  "USER_CREATED",
  "USER_UPDATED",
  "ACCESS_DENIED",
  "ASSESSMENT_SUBMITTED",
  "MANUAL_OVERRIDE",
  "IMPORT_COMMITTED",
  "GOVERNANCE_TRANSITION",
] as const;

export function AuditFilterBar({
  initial,
  divisions,
}: {
  initial: {
    action: string;
    actorRole: string;
    divisionId: string;
    entityType: string;
    q: string;
    from: string;
    to: string;
  };
  divisions: Array<{ id: string; code: string }>;
}) {
  const router = useRouter();
  const [action, setAction] = useState(initial.action);
  const [actorRole, setActorRole] = useState(initial.actorRole);
  const [divisionId, setDivisionId] = useState(initial.divisionId);
  const [entityType, setEntityType] = useState(initial.entityType);
  const [q, setQ] = useState(initial.q);
  const [from, setFrom] = useState(initial.from);
  const [to, setTo] = useState(initial.to);

  function buildQuery(extra?: Record<string, string>) {
    const params = new URLSearchParams();
    if (action) params.set("action", action);
    if (actorRole) params.set("actorRole", actorRole);
    if (divisionId) params.set("divisionId", divisionId);
    if (entityType.trim()) params.set("entityType", entityType.trim());
    if (q.trim()) params.set("q", q.trim());
    if (from) params.set("from", from);
    if (to) params.set("to", to);
    if (extra) {
      for (const [k, v] of Object.entries(extra)) {
        params.set(k, v);
      }
    }
    return params.toString();
  }

  function onSubmit(e: FormEvent) {
    e.preventDefault();
    const qs = buildQuery();
    router.push(qs ? `/audit?${qs}` : "/audit");
  }

  function onReset() {
    setAction("");
    setActorRole("");
    setDivisionId("");
    setEntityType("");
    setQ("");
    setFrom("");
    setTo("");
    router.push("/audit");
  }

  const csvUrl = `/api/audit?${buildQuery({ format: "csv", limit: "500" })}`;

  return (
    <form
      onSubmit={onSubmit}
      className="grid grid-cols-1 gap-3 rounded-lg border border-slate-200 bg-white p-4 sm:grid-cols-2 lg:grid-cols-4"
    >
      <div>
        <label htmlFor="audit-action" className="block text-[11px] font-semibold text-slate-600">
          Action
        </label>
        <select
          id="audit-action"
          value={action}
          onChange={(e) => setAction(e.target.value)}
          className="mt-1 block w-full rounded border border-slate-300 bg-white px-2.5 py-1.5 text-xs"
        >
          <option value="">All Actions</option>
          {AUDIT_ACTIONS.map((a) => (
            <option key={a} value={a}>
              {a}
            </option>
          ))}
        </select>
      </div>

      <div>
        <label htmlFor="audit-role" className="block text-[11px] font-semibold text-slate-600">
          Actor Role
        </label>
        <select
          id="audit-role"
          value={actorRole}
          onChange={(e) => setActorRole(e.target.value)}
          className="mt-1 block w-full rounded border border-slate-300 bg-white px-2.5 py-1.5 text-xs"
        >
          <option value="">All Roles</option>
          <option value="OFFICIAL">OFFICIAL</option>
          <option value="TRAINER">TRAINER</option>
          <option value="ADMIN">ADMIN</option>
        </select>
      </div>

      <div>
        <label htmlFor="audit-div" className="block text-[11px] font-semibold text-slate-600">
          Division
        </label>
        <select
          id="audit-div"
          value={divisionId}
          onChange={(e) => setDivisionId(e.target.value)}
          className="mt-1 block w-full rounded border border-slate-300 bg-white px-2.5 py-1.5 text-xs"
        >
          <option value="">All Divisions</option>
          {divisions.map((d) => (
            <option key={d.id} value={d.id}>
              {d.code}
            </option>
          ))}
        </select>
      </div>

      <div>
        <label htmlFor="audit-entity" className="block text-[11px] font-semibold text-slate-600">
          Entity Type
        </label>
        <input
          id="audit-entity"
          type="text"
          value={entityType}
          onChange={(e) => setEntityType(e.target.value)}
          placeholder="e.g., User, JobQueue"
          className="mt-1 block w-full rounded border border-slate-300 px-2.5 py-1.5 text-xs"
        />
      </div>

      <div>
        <label htmlFor="audit-q" className="block text-[11px] font-semibold text-slate-600">
          Search
        </label>
        <input
          id="audit-q"
          type="text"
          value={q}
          onChange={(e) => setQ(e.target.value)}
          placeholder="Email, reason, ID..."
          className="mt-1 block w-full rounded border border-slate-300 px-2.5 py-1.5 text-xs"
        />
      </div>

      <div>
        <label htmlFor="audit-from" className="block text-[11px] font-semibold text-slate-600">
          From Date
        </label>
        <input
          id="audit-from"
          type="date"
          value={from}
          onChange={(e) => setFrom(e.target.value)}
          className="mt-1 block w-full rounded border border-slate-300 px-2.5 py-1.5 text-xs"
        />
      </div>

      <div>
        <label htmlFor="audit-to" className="block text-[11px] font-semibold text-slate-600">
          To Date
        </label>
        <input
          id="audit-to"
          type="date"
          value={to}
          onChange={(e) => setTo(e.target.value)}
          className="mt-1 block w-full rounded border border-slate-300 px-2.5 py-1.5 text-xs"
        />
      </div>

      <div className="flex flex-wrap items-end justify-end gap-2">
        <button
          type="button"
          onClick={onReset}
          className="cursor-pointer rounded border border-slate-300 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-100"
        >
          Reset
        </button>
        <button
          type="submit"
          className="cursor-pointer rounded bg-blue-900 px-3 py-1.5 text-xs font-semibold text-white hover:bg-blue-950"
        >
          Filter
        </button>
        <a
          href={csvUrl}
          className="inline-flex cursor-pointer items-center gap-1 rounded border border-slate-300 bg-white px-3 py-1.5 text-xs font-semibold text-slate-800 hover:bg-slate-100"
        >
          <Download className="h-3.5 w-3.5" aria-hidden="true" />
          Export Filtered CSV
        </a>
      </div>
    </form>
  );
}
