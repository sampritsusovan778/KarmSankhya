"use client";

import { useRouter } from "next/navigation";
import { useEffect, useState, type FormEvent } from "react";
import { Plus, Search, X } from "lucide-react";

export interface AdminUserRow {
  id: string;
  employeeCode: string;
  email: string;
  fullName: string;
  fullNameHi: string | null;
  designation: string;
  cadre: string;
  role: "OFFICIAL" | "TRAINER" | "ADMIN";
  isActive: boolean;
  divisionId: string;
  divisionCode: string;
  divisionNameEn: string;
  evidenceCount: number;
  createdAt: string;
}

export interface AdminDivisionOption {
  id: string;
  code: string;
  nameEn: string;
}

const ROLE_STYLES: Record<AdminUserRow["role"], string> = {
  ADMIN: "border-indigo-200 bg-indigo-50 text-indigo-900",
  TRAINER: "border-blue-200 bg-blue-50 text-blue-900",
  OFFICIAL: "border-slate-200 bg-slate-100 text-slate-800",
};

export function AdminUsersPanel({
  users,
  divisions,
  currentAdminId,
}: {
  users: AdminUserRow[];
  divisions: AdminDivisionOption[];
  currentAdminId: string;
}) {
  const router = useRouter();
  const [search, setSearch] = useState("");
  const [roleFilter, setRoleFilter] = useState<"ALL" | AdminUserRow["role"]>("ALL");
  const [divisionFilter, setDivisionFilter] = useState("ALL");
  const [statusFilter, setStatusFilter] = useState<"ALL" | "ACTIVE" | "INACTIVE">("ALL");

  const [editing, setEditing] = useState<AdminUserRow | null>(null);
  const [editRole, setEditRole] = useState<AdminUserRow["role"]>("OFFICIAL");
  const [editDivisionId, setEditDivisionId] = useState("");
  const [editCadre, setEditCadre] = useState("");
  const [editDesignation, setEditDesignation] = useState("");
  const [editActive, setEditActive] = useState(true);
  const [editReason, setEditReason] = useState("");

  const [creating, setCreating] = useState(false);
  const [newEmployeeCode, setNewEmployeeCode] = useState("");
  const [newEmail, setNewEmail] = useState("");
  const [newFullName, setNewFullName] = useState("");
  const [newDesignation, setNewDesignation] = useState("");
  const [newCadre, setNewCadre] = useState("ISS");
  const [newDivisionId, setNewDivisionId] = useState(divisions[0]?.id ?? "");
  const [newRole, setNewRole] = useState<AdminUserRow["role"]>("OFFICIAL");
  const [newPassword, setNewPassword] = useState("");
  const [newReason, setNewReason] = useState("");

  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState<{ kind: "ok" | "err"; text: string } | null>(null);
  const [tempPasswordBanner, setTempPasswordBanner] = useState<{
    email: string;
    password: string;
  } | null>(null);

  useEffect(() => {
    if (!editing && !creating) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        setEditing(null);
        setCreating(false);
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [editing, creating]);

  const filtered = users.filter((u) => {
    if (roleFilter !== "ALL" && u.role !== roleFilter) return false;
    if (divisionFilter !== "ALL" && u.divisionId !== divisionFilter) return false;
    if (statusFilter === "ACTIVE" && !u.isActive) return false;
    if (statusFilter === "INACTIVE" && u.isActive) return false;
    if (search.trim()) {
      const q = search.trim().toLowerCase();
      return (
        u.fullName.toLowerCase().includes(q) ||
        u.email.toLowerCase().includes(q) ||
        u.employeeCode.toLowerCase().includes(q) ||
        u.designation.toLowerCase().includes(q)
      );
    }
    return true;
  });

  function openEdit(u: AdminUserRow) {
    setEditing(u);
    setEditRole(u.role);
    setEditDivisionId(u.divisionId);
    setEditCadre(u.cadre);
    setEditDesignation(u.designation);
    setEditActive(u.isActive);
    setEditReason("");
    setNotice(null);
  }

  async function onSaveEdit(event: FormEvent) {
    event.preventDefault();
    if (!editing) return;
    setBusy(true);
    setNotice(null);
    try {
      const res = await fetch(`/api/admin/users/${editing.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          role: editRole,
          divisionId: editDivisionId,
          cadre: editCadre.trim(),
          designation: editDesignation.trim(),
          isActive: editActive,
          reason: editReason.trim(),
        }),
      });
      const body = (await res.json()) as { error?: string };
      if (!res.ok) {
        setNotice({ kind: "err", text: body.error ?? "Failed to update user." });
        return;
      }
      setEditing(null);
      setNotice({ kind: "ok", text: `Updated ${editing.fullName} and logged audit entry.` });
      router.refresh();
    } finally {
      setBusy(false);
    }
  }

  async function onCreateUser(event: FormEvent) {
    event.preventDefault();
    setBusy(true);
    setNotice(null);
    setTempPasswordBanner(null);
    try {
      const res = await fetch("/api/admin/users", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          employeeCode: newEmployeeCode.trim(),
          email: newEmail.trim(),
          fullName: newFullName.trim(),
          designation: newDesignation.trim(),
          cadre: newCadre.trim(),
          divisionId: newDivisionId,
          role: newRole,
          password: newPassword.trim() || undefined,
          reason: newReason.trim(),
        }),
      });
      const body = (await res.json()) as {
        error?: string;
        user?: { email: string; fullName: string };
        temporaryPassword?: string | null;
      };
      if (!res.ok) {
        setNotice({ kind: "err", text: body.error ?? "Failed to create user." });
        return;
      }
      if (body.temporaryPassword && body.user) {
        setTempPasswordBanner({
          email: body.user.email,
          password: body.temporaryPassword,
        });
      }
      setCreating(false);
      setNewEmployeeCode("");
      setNewEmail("");
      setNewFullName("");
      setNewDesignation("");
      setNewPassword("");
      setNewReason("");
      setNotice({
        kind: "ok",
        text: `Created ${body.user?.fullName ?? "official"} and logged USER_CREATED audit event.`,
      });
      router.refresh();
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="space-y-4">
      {tempPasswordBanner && (
        <div
          role="alert"
          className="flex flex-wrap items-center justify-between gap-2 rounded-md border border-amber-300 bg-amber-50 px-4 py-3 text-xs text-amber-950"
        >
          <span>
            <strong>One-time temporary password</strong> for {tempPasswordBanner.email}:{" "}
            <code className="rounded bg-white px-2 py-0.5 font-mono font-bold">
              {tempPasswordBanner.password}
            </code>{" "}
            (copy now — it will not be shown again).
          </span>
          <button
            type="button"
            onClick={() => setTempPasswordBanner(null)}
            className="cursor-pointer rounded border border-amber-400 bg-white px-2 py-0.5 text-[11px] font-semibold"
          >
            Dismiss
          </button>
        </div>
      )}

      {notice && !editing && !creating && (
        <div
          role={notice.kind === "err" ? "alert" : "status"}
          className={`rounded border px-3 py-2 text-xs font-medium ${
            notice.kind === "err"
              ? "border-red-300 bg-red-50 text-red-800"
              : "border-emerald-300 bg-emerald-50 text-emerald-900"
          }`}
        >
          {notice.text}
        </div>
      )}

      <div className="flex flex-wrap items-end justify-between gap-3 rounded-lg border border-slate-200 bg-white p-4">
        <div className="flex flex-wrap items-end gap-3">
          <div>
            <label htmlFor="user-search" className="block text-[11px] font-semibold text-slate-600">
              Search
            </label>
            <div className="relative mt-1">
              <Search
                className="pointer-events-none absolute left-2.5 top-2 h-3.5 w-3.5 text-slate-400"
                aria-hidden="true"
              />
              <input
                id="user-search"
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Name, email, code..."
                className="w-56 rounded border border-slate-300 py-1.5 pl-8 pr-2.5 text-xs"
              />
            </div>
          </div>

          <div>
            <label htmlFor="user-role-filter" className="block text-[11px] font-semibold text-slate-600">
              Role
            </label>
            <select
              id="user-role-filter"
              value={roleFilter}
              onChange={(e) => {
                const v = e.target.value;
                setRoleFilter(
                  v === "OFFICIAL" || v === "TRAINER" || v === "ADMIN" ? v : "ALL"
                );
              }}
              className="mt-1 rounded border border-slate-300 bg-white px-2.5 py-1.5 text-xs"
            >
              <option value="ALL">All Roles</option>
              <option value="OFFICIAL">OFFICIAL</option>
              <option value="TRAINER">TRAINER</option>
              <option value="ADMIN">ADMIN</option>
            </select>
          </div>

          <div>
            <label htmlFor="user-div-filter" className="block text-[11px] font-semibold text-slate-600">
              Division
            </label>
            <select
              id="user-div-filter"
              value={divisionFilter}
              onChange={(e) => setDivisionFilter(e.target.value)}
              className="mt-1 rounded border border-slate-300 bg-white px-2.5 py-1.5 text-xs"
            >
              <option value="ALL">All Divisions</option>
              {divisions.map((d) => (
                <option key={d.id} value={d.id}>
                  {d.code} — {d.nameEn}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label htmlFor="user-status-filter" className="block text-[11px] font-semibold text-slate-600">
              Status
            </label>
            <select
              id="user-status-filter"
              value={statusFilter}
              onChange={(e) => {
                const v = e.target.value;
                setStatusFilter(v === "ACTIVE" || v === "INACTIVE" ? v : "ALL");
              }}
              className="mt-1 rounded border border-slate-300 bg-white px-2.5 py-1.5 text-xs"
            >
              <option value="ALL">All</option>
              <option value="ACTIVE">Active</option>
              <option value="INACTIVE">Inactive</option>
            </select>
          </div>
        </div>

        <button
          type="button"
          onClick={() => {
            setCreating(true);
            setNotice(null);
          }}
          className="inline-flex cursor-pointer items-center gap-1.5 rounded-md bg-blue-900 px-3.5 py-2 text-xs font-semibold text-white hover:bg-blue-950"
        >
          <Plus className="h-3.5 w-3.5" aria-hidden="true" />
          Add Official
        </button>
      </div>

      <div className="overflow-x-auto rounded-lg border border-slate-200 bg-white">
        <table className="min-w-full divide-y divide-slate-200 text-left text-xs">
          <thead className="bg-slate-50 font-semibold uppercase tracking-wide text-slate-600">
            <tr>
              <th scope="col" className="px-4 py-3">Official</th>
              <th scope="col" className="px-4 py-3">Role</th>
              <th scope="col" className="px-4 py-3">Division / Cadre</th>
              <th scope="col" className="px-4 py-3">Designation</th>
              <th scope="col" className="px-4 py-3 text-right">Evidence</th>
              <th scope="col" className="px-4 py-3">Status</th>
              <th scope="col" className="px-4 py-3 text-right">Action</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {filtered.length === 0 ? (
              <tr>
                <td colSpan={7} className="px-4 py-8 text-center text-slate-500">
                  No users match the selected filters.
                </td>
              </tr>
            ) : (
              filtered.map((u) => (
                <tr key={u.id} className="hover:bg-slate-50">
                  <td className="px-4 py-2.5">
                    <p className="font-semibold text-slate-900">{u.fullName}</p>
                    <p className="font-mono text-[11px] text-slate-500">
                      {u.employeeCode} · {u.email}
                    </p>
                  </td>
                  <td className="px-4 py-2.5">
                    <span
                      className={`inline-flex rounded border px-2 py-0.5 font-mono text-[11px] font-semibold ${ROLE_STYLES[u.role]}`}
                    >
                      {u.role}
                    </span>
                  </td>
                  <td className="px-4 py-2.5 font-mono text-slate-700">
                    {u.divisionCode} · {u.cadre}
                  </td>
                  <td className="px-4 py-2.5 text-slate-700">{u.designation}</td>
                  <td className="px-4 py-2.5 text-right font-mono tabular-nums text-slate-800">
                    {u.evidenceCount}
                  </td>
                  <td className="px-4 py-2.5">
                    <span
                      className={`inline-flex rounded border px-2 py-0.5 text-[11px] font-semibold ${
                        u.isActive
                          ? "border-emerald-200 bg-emerald-50 text-emerald-900"
                          : "border-red-200 bg-red-50 text-red-800"
                      }`}
                    >
                      {u.isActive ? "ACTIVE" : "INACTIVE"}
                    </span>
                  </td>
                  <td className="px-4 py-2.5 text-right">
                    <button
                      type="button"
                      onClick={() => openEdit(u)}
                      className="cursor-pointer rounded border border-slate-300 bg-white px-2.5 py-1 text-[11px] font-semibold text-slate-800 hover:bg-slate-100"
                    >
                      Edit
                    </button>
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>

      {/* Edit User Modal */}
      {editing && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label={`Edit ${editing.fullName}`}
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 p-4"
          onClick={(e) => {
            if (e.target === e.currentTarget) setEditing(null);
          }}
        >
          <form
            onSubmit={onSaveEdit}
            className="w-full max-w-lg space-y-4 rounded-lg bg-white p-5 shadow-xl"
          >
            <div className="flex items-start justify-between border-b border-slate-200 pb-3">
              <div>
                <h2 className="text-base font-bold text-slate-900">Edit Governance Scope</h2>
                <p className="font-mono text-xs text-slate-500">
                  {editing.fullName} · {editing.email}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setEditing(null)}
                aria-label="Close"
                className="cursor-pointer rounded border border-slate-300 p-1 text-slate-700 hover:bg-slate-100"
              >
                <X className="h-4 w-4" aria-hidden="true" />
              </button>
            </div>

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <div>
                <label className="block text-xs font-semibold text-slate-700">Role</label>
                <select
                  value={editRole}
                  disabled={editing.id === currentAdminId}
                  onChange={(e) => {
                    const v = e.target.value;
                    if (v === "OFFICIAL" || v === "TRAINER" || v === "ADMIN") setEditRole(v);
                  }}
                  className="mt-1 block w-full rounded border border-slate-300 bg-white px-2.5 py-1.5 text-xs disabled:bg-slate-100"
                >
                  <option value="OFFICIAL">OFFICIAL</option>
                  <option value="TRAINER">TRAINER</option>
                  <option value="ADMIN">ADMIN</option>
                </select>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700">Division</label>
                <select
                  value={editDivisionId}
                  onChange={(e) => setEditDivisionId(e.target.value)}
                  className="mt-1 block w-full rounded border border-slate-300 bg-white px-2.5 py-1.5 text-xs"
                >
                  {divisions.map((d) => (
                    <option key={d.id} value={d.id}>
                      {d.code} — {d.nameEn}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700">Cadre</label>
                <input
                  required
                  value={editCadre}
                  onChange={(e) => setEditCadre(e.target.value)}
                  className="mt-1 block w-full rounded border border-slate-300 px-2.5 py-1.5 text-xs"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700">Designation</label>
                <input
                  required
                  value={editDesignation}
                  onChange={(e) => setEditDesignation(e.target.value)}
                  className="mt-1 block w-full rounded border border-slate-300 px-2.5 py-1.5 text-xs"
                />
              </div>
            </div>

            <label className="flex items-center gap-2 text-xs font-semibold text-slate-800">
              <input
                type="checkbox"
                checked={editActive}
                disabled={editing.id === currentAdminId}
                onChange={(e) => setEditActive(e.target.checked)}
              />
              Account Active (unchecking revokes all active sessions)
            </label>

            <div>
              <label className="block text-xs font-semibold text-slate-700">
                Mandatory Audit Reason (min 5 characters)
              </label>
              <textarea
                required
                minLength={5}
                rows={2}
                value={editReason}
                onChange={(e) => setEditReason(e.target.value)}
                placeholder="Order reference, transfer memo, or role change justification..."
                className="mt-1 block w-full rounded border border-slate-300 px-2.5 py-1.5 text-xs"
              />
            </div>

            {notice && notice.kind === "err" && (
              <div role="alert" className="rounded border border-red-300 bg-red-50 px-3 py-1.5 text-xs text-red-800">
                {notice.text}
              </div>
            )}

            <div className="flex justify-end gap-2 border-t border-slate-100 pt-3">
              <button
                type="button"
                onClick={() => setEditing(null)}
                className="cursor-pointer rounded border border-slate-300 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-100"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={busy || editReason.trim().length < 5}
                className="cursor-pointer rounded bg-blue-900 px-4 py-1.5 text-xs font-semibold text-white hover:bg-blue-950 disabled:opacity-50"
              >
                {busy ? "Saving..." : "Save Changes"}
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Create User Modal */}
      {creating && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Add Official"
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 p-4"
          onClick={(e) => {
            if (e.target === e.currentTarget) setCreating(false);
          }}
        >
          <form
            onSubmit={onCreateUser}
            className="w-full max-w-lg space-y-3 rounded-lg bg-white p-5 shadow-xl"
          >
            <div className="flex items-start justify-between border-b border-slate-200 pb-3">
              <h2 className="text-base font-bold text-slate-900">Add Managed Official</h2>
              <button
                type="button"
                onClick={() => setCreating(false)}
                aria-label="Close"
                className="cursor-pointer rounded border border-slate-300 p-1 text-slate-700 hover:bg-slate-100"
              >
                <X className="h-4 w-4" aria-hidden="true" />
              </button>
            </div>

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <div>
                <label className="block text-xs font-semibold text-slate-700">Employee Code</label>
                <input
                  required
                  value={newEmployeeCode}
                  onChange={(e) => setNewEmployeeCode(e.target.value)}
                  placeholder="MOSPI-2026-010"
                  className="mt-1 block w-full rounded border border-slate-300 px-2.5 py-1.5 text-xs"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700">Official Email</label>
                <input
                  required
                  type="email"
                  value={newEmail}
                  onChange={(e) => setNewEmail(e.target.value)}
                  placeholder="name@mospi.gov.in"
                  className="mt-1 block w-full rounded border border-slate-300 px-2.5 py-1.5 text-xs"
                />
              </div>
              <div className="sm:col-span-2">
                <label className="block text-xs font-semibold text-slate-700">Full Name</label>
                <input
                  required
                  value={newFullName}
                  onChange={(e) => setNewFullName(e.target.value)}
                  className="mt-1 block w-full rounded border border-slate-300 px-2.5 py-1.5 text-xs"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700">Designation</label>
                <input
                  required
                  value={newDesignation}
                  onChange={(e) => setNewDesignation(e.target.value)}
                  placeholder="Deputy Director"
                  className="mt-1 block w-full rounded border border-slate-300 px-2.5 py-1.5 text-xs"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700">Cadre</label>
                <input
                  required
                  value={newCadre}
                  onChange={(e) => setNewCadre(e.target.value)}
                  className="mt-1 block w-full rounded border border-slate-300 px-2.5 py-1.5 text-xs"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700">Division</label>
                <select
                  value={newDivisionId}
                  onChange={(e) => setNewDivisionId(e.target.value)}
                  className="mt-1 block w-full rounded border border-slate-300 bg-white px-2.5 py-1.5 text-xs"
                >
                  {divisions.map((d) => (
                    <option key={d.id} value={d.id}>
                      {d.code} — {d.nameEn}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700">Role</label>
                <select
                  value={newRole}
                  onChange={(e) => {
                    const v = e.target.value;
                    if (v === "OFFICIAL" || v === "TRAINER" || v === "ADMIN") setNewRole(v);
                  }}
                  className="mt-1 block w-full rounded border border-slate-300 bg-white px-2.5 py-1.5 text-xs"
                >
                  <option value="OFFICIAL">OFFICIAL</option>
                  <option value="TRAINER">TRAINER</option>
                  <option value="ADMIN">ADMIN</option>
                </select>
              </div>
              <div className="sm:col-span-2">
                <label className="block text-xs font-semibold text-slate-700">
                  Initial Password (optional — auto-generates a strong random password if blank)
                </label>
                <input
                  type="password"
                  minLength={10}
                  value={newPassword}
                  onChange={(e) => setNewPassword(e.target.value)}
                  className="mt-1 block w-full rounded border border-slate-300 px-2.5 py-1.5 text-xs"
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700">
                Mandatory Audit Reason (min 5 characters)
              </label>
              <textarea
                required
                minLength={5}
                rows={2}
                value={newReason}
                onChange={(e) => setNewReason(e.target.value)}
                placeholder="Onboarding order or HRMS nomination ref..."
                className="mt-1 block w-full rounded border border-slate-300 px-2.5 py-1.5 text-xs"
              />
            </div>

            {notice && notice.kind === "err" && (
              <div role="alert" className="rounded border border-red-300 bg-red-50 px-3 py-1.5 text-xs text-red-800">
                {notice.text}
              </div>
            )}

            <div className="flex justify-end gap-2 border-t border-slate-100 pt-3">
              <button
                type="button"
                onClick={() => setCreating(false)}
                className="cursor-pointer rounded border border-slate-300 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-100"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={busy || newReason.trim().length < 5}
                className="cursor-pointer rounded bg-blue-900 px-4 py-1.5 text-xs font-semibold text-white hover:bg-blue-950 disabled:opacity-50"
              >
                {busy ? "Creating..." : "Create Official"}
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
