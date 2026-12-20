import Link from "next/link";
import { redirect } from "next/navigation";
import { evaluateAccess } from "@/lib/auth/rbac";
import { getCurrentSession } from "@/lib/auth/session";
import { MESSAGES } from "@/lib/i18n/messages";
import { getActiveLocale } from "@/lib/i18n/server";
import { listCompetencyOntology, listRoleBenchmarks } from "@/modules/competency";
import { AppShell } from "@/components/app-shell";
import { BenchmarkDeleteButton } from "@/components/benchmark-delete-button";
import { BenchmarkForm } from "@/components/benchmark-form";

export default async function BenchmarksPage() {
  const session = await getCurrentSession();
  if (!session) redirect("/login");

  const locale = await getActiveLocale(session.preferredLang);
  const m = MESSAGES[locale];

  if (!evaluateAccess(session, "competency:manage").allowed) {
    return (
      <AppShell user={session} locale={locale} activePath="/competencies/benchmarks">
        <div
          role="alert"
          className="rounded-lg border border-amber-300 bg-amber-50 p-6 text-sm font-medium text-amber-900"
        >
          {m.accessDenied}
        </div>
      </AppShell>
    );
  }

  const [benchmarks, competencies] = await Promise.all([
    listRoleBenchmarks(session),
    listCompetencyOntology(session),
  ]);

  return (
    <AppShell user={session} locale={locale} activePath="/competencies/benchmarks">
      <div className="space-y-6">
        <div>
          <p className="font-mono text-[10px] font-semibold uppercase tracking-[0.14em] text-[#FF5A1F]">
            FRAC Governance · Role Targets
          </p>
          <h1 className="mt-1 font-serif text-3xl font-normal tracking-tight text-[#0F1115]">
            Role &amp; Cadre Benchmarks
          </h1>
          <p className="mt-1 text-sm text-[#646B75]">
            Configure target proficiency levels for current roles, career progression, and
            divisional mandates.
          </p>
        </div>

        <nav
          aria-label="Competency governance tabs"
          className="flex flex-wrap gap-1 border-b border-[#D7DCE2]"
        >
          <Link
            href="/competencies"
            className="border-b-2 border-transparent px-4 py-2 text-xs font-medium text-[#646B75] hover:text-[#0F1115]"
          >
            Competency Matrix
          </Link>
          <Link
            href="/competencies/benchmarks"
            aria-current="page"
            className="border-b-2 border-[#FF5A1F] px-4 py-2 text-xs font-semibold text-[#0F1115]"
          >
            Role Benchmarks
          </Link>
          <Link
            href="/competencies/import"
            className="border-b-2 border-transparent px-4 py-2 text-xs font-medium text-[#646B75] hover:text-[#0F1115]"
          >
            HRMS Import
          </Link>
        </nav>

        <BenchmarkForm
          competencies={competencies.map((c) => ({
            id: c.id,
            code: c.code,
            nameEn: c.nameEn,
          }))}
        />

        <div className="overflow-x-auto rounded-2xl border border-[#D7DCE2] bg-white">
          <table className="min-w-full divide-y divide-[#E2E6EC] text-left text-sm">
            <thead className="sticky top-0 bg-[#F7F8FA] font-mono text-[10px] font-semibold uppercase tracking-wider text-[#646B75]">
              <tr>
                <th scope="col" className="px-4 py-3">Designation</th>
                <th scope="col" className="px-4 py-3">Cadre</th>
                <th scope="col" className="px-4 py-3">Division</th>
                <th scope="col" className="px-4 py-3">Lens</th>
                <th scope="col" className="px-4 py-3">Competency</th>
                <th scope="col" className="px-4 py-3">Target</th>
                <th scope="col" className="px-4 py-3 text-right">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {benchmarks.length === 0 ? (
                <tr>
                  <td colSpan={7} className="px-4 py-8 text-center text-xs text-slate-500">
                    No role benchmarks configured yet.
                  </td>
                </tr>
              ) : (
                benchmarks.map((bm) => (
                  <tr key={bm.id} className="hover:bg-slate-50">
                    <td className="px-4 py-2.5 font-medium text-slate-900">{bm.designation}</td>
                    <td className="px-4 py-2.5 text-slate-700">{bm.cadre}</td>
                    <td className="px-4 py-2.5 font-mono text-xs text-slate-600">
                      {bm.divisionCode ?? "ALL"}
                    </td>
                    <td className="px-4 py-2.5 text-xs text-slate-700">{bm.kind}</td>
                    <td className="px-4 py-2.5 text-slate-800">
                      <span className="font-mono text-xs font-semibold">{bm.competency.code}</span>{" "}
                      {bm.competency.nameEn}
                    </td>
                    <td className="px-4 py-2.5 font-mono font-bold text-slate-900">
                      L{bm.targetLevel}
                    </td>
                    <td className="px-4 py-2.5 text-right">
                      <BenchmarkDeleteButton
                        benchmarkId={bm.id}
                        label={`${bm.designation} ${bm.competency.code}`}
                      />
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>
    </AppShell>
  );
}
