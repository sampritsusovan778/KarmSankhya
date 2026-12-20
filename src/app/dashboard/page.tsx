import Link from "next/link";
import { redirect } from "next/navigation";
import { getCurrentSession } from "@/lib/auth/session";
import { MESSAGES } from "@/lib/i18n/messages";
import { getActiveLocale } from "@/lib/i18n/server";
import {
  buildDomainGapProfile,
  buildHeatmapMatrix,
  buildPriorityDistribution,
  getAdminDashboardData,
  getLearnerDashboardData,
  getTrainerDashboardData,
} from "@/modules/analytics";
import { getUserGapReport, listOfficialsForSelect } from "@/modules/competency";
import { AppShell } from "@/components/app-shell";
import { TpacNominationTable } from "@/components/tpac-nomination-table";
import {
  CohortWeakCompetenciesChart,
  DashboardSectionTabs,
  DivisionHeatmapMatrix,
  DomainProficiencyChart,
  GapDiagnosticsTable,
  LensPriorityChart,
  QuestionBankChart,
  TpacCapacityChart,
  type DashboardTabItem,
} from "@/components/charts";

export default async function DashboardPage({
  searchParams,
}: {
  searchParams: Promise<{ userId?: string }>;
}) {
  const session = await getCurrentSession();
  if (!session) {
    redirect("/login");
  }

  const locale = await getActiveLocale(session.preferredLang);
  const m = MESSAGES[locale];
  const params = await searchParams;
  const isTrainer = session.role === "TRAINER";
  const isAdmin = session.role === "ADMIN";
  const canInspectOthers = isAdmin || isTrainer;
  const officials = canInspectOthers ? await listOfficialsForSelect(session) : [];
  const defaultTrainee = canInspectOthers
    ? officials.find((o) => o.role === "OFFICIAL") ?? officials[0]
    : undefined;
  const targetUserId = canInspectOthers
    ? (params.userId ?? defaultTrainee?.id ?? session.id)
    : session.id;

  const [learner, gapReport, trainer, admin] = await Promise.all([
    isTrainer || isAdmin ? Promise.resolve(null) : getLearnerDashboardData(session),
    getUserGapReport(session, targetUserId),
    canInspectOthers ? getTrainerDashboardData(session) : Promise.resolve(null),
    isAdmin ? getAdminDashboardData(session) : Promise.resolve(null),
  ]);

  const { subject, summary } = gapReport;
  const domainProfile = buildDomainGapProfile(summary.items);
  const priorityDistribution = buildPriorityDistribution(summary.items);
  const heatmapMatrix = admin ? buildHeatmapMatrix(admin.heatmap) : null;

  const draftQuestions =
    trainer?.questionsByStatus.find((q) => q.status === "DRAFT")?.count ?? 0;
  const activeQuestions =
    trainer?.questionsByStatus.find((q) => q.status === "ACTIVE")?.count ?? 0;

  const tabs: DashboardTabItem[] = isAdmin && admin
    ? [
        { id: "overview", label: "Command Overview" },
        {
          id: "analytics",
          label: "Workforce Intelligence",
          badge: `${admin.totalOfficials} officials`,
        },
        {
          id: "operations",
          label: "Academy Operations",
          badge: `${admin.pendingGovernanceCount} pending`,
        },
        {
          id: "inspect-official",
          label: "Official Gap Inspector",
        },
      ]
    : isTrainer
      ? [
          { id: "overview", label: "Faculty Overview" },
          {
            id: "analytics",
            label: "Trainer Operations",
            badge: `${draftQuestions} draft${draftQuestions === 1 ? "" : "s"}`,
          },
          {
            id: "gaps",
            label: "Trainee Gap Inspector",
            badge: `${summary.gapCount} gap${summary.gapCount === 1 ? "" : "s"}`,
          },
        ]
      : [
          { id: "overview", label: "Overview" },
          {
            id: "gaps",
            label: "Gaps & Diagnostics",
            badge: `${summary.gapCount} gap${summary.gapCount === 1 ? "" : "s"}`,
          },
          {
            id: "activity",
            label: "Recent Activity",
          },
        ];

  return (
    <AppShell user={session} locale={locale} activePath="/dashboard">
      <div className="space-y-8">
        <section
          id="overview"
          className="scroll-mt-16 rounded-2xl border border-[#D7DCE2] bg-white p-6"
        >
          <div className="flex flex-wrap items-start justify-between gap-4">
            <div>
              <p className="font-mono text-[10px] font-semibold uppercase tracking-[0.14em] text-[#FF5A1F]">
                {isAdmin
                  ? "DIID · Command Overview"
                  : isTrainer
                    ? "NSSTA · Faculty Workspace"
                    : "Official · Competency Overview"}
              </p>
              <h1 className="mt-1 font-serif text-3xl font-normal tracking-tight text-[#0F1115]">
                {m.welcome},{" "}
                {locale === "hi" && session.fullNameHi ? session.fullNameHi : session.fullName}
              </h1>
              <p className="mt-1 font-mono text-xs text-[#646B75]">
                {session.designation} · {session.cadre} ·{" "}
                {locale === "hi" ? session.divisionNameHi : session.divisionNameEn} (
                {session.divisionCode})
              </p>
            </div>
            <div className="flex flex-wrap gap-2">
              {isAdmin ? (
                <>
                  <Link
                    href="/admin/users"
                    className="sk-btn-hot px-4 py-2 text-xs"
                  >
                    {m.navWorkforceDirectory}
                  </Link>
                  <Link
                    href="/assessments/review"
                    className="inline-flex items-center rounded-full border border-[#0F1115] bg-white px-4 py-2 text-xs font-semibold text-[#0F1115] transition-colors hover:bg-[#F7F8FA]"
                  >
                    {m.navSmeIntegrityAudit}
                  </Link>
                  <Link
                    href="/catalog/sync"
                    className="inline-flex items-center rounded-full border border-[#D7DCE2] bg-white px-4 py-2 text-xs font-semibold text-[#2A2E35] transition-colors hover:border-[#0F1115]"
                  >
                    {m.navSyncJobs}
                  </Link>
                </>
              ) : isTrainer ? (
                <>
                  <Link
                    href="/assessments"
                    className="sk-btn-hot px-4 py-2 text-xs"
                  >
                    Upload Material / Generate MCQs
                  </Link>
                  <Link
                    href="/assessments/review"
                    className="inline-flex items-center rounded-full border border-[#0F1115] bg-white px-4 py-2 text-xs font-semibold text-[#0F1115] transition-colors hover:bg-[#F7F8FA]"
                  >
                    Open SME &amp; Integrity Queue
                  </Link>
                  <Link
                    href="/competencies"
                    className="inline-flex items-center rounded-full border border-[#D7DCE2] bg-white px-4 py-2 text-xs font-semibold text-[#2A2E35] transition-colors hover:border-[#0F1115]"
                  >
                    {m.navTraineeCompetencies}
                  </Link>
                </>
              ) : (
                <>
                  <a
                    href="#gaps"
                    className="sk-btn-hot px-4 py-2 text-xs"
                  >
                    {m.actionReviewGaps}
                  </a>
                  <Link
                    href="/idp"
                    className="inline-flex items-center rounded-full border border-[#0F1115] bg-white px-4 py-2 text-xs font-semibold text-[#0F1115] transition-colors hover:bg-[#F7F8FA]"
                  >
                    {m.actionOpenIdp}
                  </Link>
                  <Link
                    href="/competencies"
                    className="inline-flex items-center rounded-full border border-[#D7DCE2] bg-white px-4 py-2 text-xs font-semibold text-[#2A2E35] transition-colors hover:border-[#0F1115]"
                  >
                    {m.navCompetencies}
                  </Link>
                </>
              )}
            </div>
          </div>

          {isAdmin && admin ? (
            <dl className="mt-6 grid grid-cols-2 gap-3.5 border-t border-[#E2E6EC] pt-5 sm:grid-cols-3 lg:grid-cols-5">
              <Link
                href="/admin/users"
                className="rounded-xl border border-[#D7DCE2] border-t-2 border-t-[#0F1115] bg-[#F7F8FA] p-3.5 transition-colors hover:border-[#0F1115] hover:bg-white"
              >
                <dt className="font-mono text-[10px] font-semibold uppercase tracking-wider text-[#646B75]">
                  Active Officials →
                </dt>
                <dd className="mt-1.5 font-mono text-2xl font-bold tabular-nums text-[#0F1115]">
                  {admin.totalOfficials}
                </dd>
              </Link>
              <Link
                href="/competencies"
                className="rounded-xl border border-[#D7DCE2] border-t-2 border-t-[#FF5A1F] bg-[#F7F8FA] p-3.5 transition-colors hover:border-[#0F1115] hover:bg-white"
              >
                <dt className="font-mono text-[10px] font-semibold uppercase tracking-wider text-[#646B75]">
                  Evidence Ledger Entries →
                </dt>
                <dd className="mt-1.5 font-mono text-2xl font-bold tabular-nums text-[#0F1115]">
                  {admin.totalEvidenceRows}
                </dd>
              </Link>
              <div className="rounded-xl border border-emerald-200 border-t-2 border-t-[#047857] bg-emerald-50/70 p-3.5">
                <dt className="font-mono text-[10px] font-semibold uppercase tracking-wider text-[#047857]">
                  Pre/Post Training Lift
                </dt>
                <dd className="mt-1.5 font-mono text-2xl font-bold tabular-nums text-[#047857]">
                  {admin.lift.avgLiftLevels >= 0 ? "+" : ""}
                  {admin.lift.avgLiftLevels}L
                </dd>
                <dd className="font-mono text-[10px] text-[#047857]">
                  {admin.lift.pairedObservations} paired obs.
                </dd>
              </div>
              <Link
                href="/assessments/review"
                className="rounded-xl border border-[#FF5A1F]/30 border-t-2 border-t-[#FF5A1F] bg-[#FFE1D3]/45 p-3.5 transition-colors hover:border-[#FF5A1F]"
              >
                <dt className="font-mono text-[10px] font-semibold uppercase tracking-wider text-[#B8380B]">
                  Pending Governance Queue →
                </dt>
                <dd className="mt-1.5 font-mono text-2xl font-bold tabular-nums text-[#B8380B]">
                  {admin.pendingGovernanceCount}
                </dd>
                <dd className="font-mono text-[10px] text-[#B8380B]">
                  {admin.draftQuestionsCount} draft · {admin.flaggedAttemptsCount} flagged
                </dd>
              </Link>
              <Link
                href="/catalog/sync"
                className={`rounded-xl border border-t-2 p-3.5 transition-colors hover:border-[#B91C1C] ${
                  admin.failedJobsCount > 0
                    ? "border-red-200 border-t-[#B91C1C] bg-red-50/70"
                    : "border-[#D7DCE2] border-t-[#646B75] bg-[#F7F8FA]"
                }`}
              >
                <dt className="font-mono text-[10px] font-semibold uppercase tracking-wider text-[#646B75]">
                  Failed / Dead-Letter Jobs →
                </dt>
                <dd
                  className={`mt-1.5 font-mono text-2xl font-bold tabular-nums ${
                    admin.failedJobsCount > 0 ? "text-[#B91C1C]" : "text-[#0F1115]"
                  }`}
                >
                  {admin.failedJobsCount}
                </dd>
              </Link>
            </dl>
          ) : isTrainer && trainer ? (
            <dl className="mt-6 grid grid-cols-2 gap-3.5 border-t border-[#E2E6EC] pt-5 sm:grid-cols-3 lg:grid-cols-5">
              <div className="rounded-xl border border-[#FF5A1F]/30 border-t-2 border-t-[#FF5A1F] bg-[#FFE1D3]/45 p-3.5">
                <dt className="font-mono text-[10px] font-semibold uppercase tracking-wider text-[#B8380B]">
                  Draft MCQs Awaiting Review
                </dt>
                <dd className="mt-1.5 font-mono text-2xl font-bold tabular-nums text-[#B8380B]">
                  {draftQuestions}
                </dd>
              </div>
              <div className="rounded-xl border border-red-200 border-t-2 border-t-[#B91C1C] bg-red-50/70 p-3.5">
                <dt className="font-mono text-[10px] font-semibold uppercase tracking-wider text-[#B91C1C]">
                  Flagged Proctored Attempts
                </dt>
                <dd className="mt-1.5 font-mono text-2xl font-bold tabular-nums text-[#B91C1C]">
                  {trainer.flaggedAttemptsCount}
                </dd>
              </div>
              <div className="rounded-xl border border-[#D7DCE2] border-t-2 border-t-[#646B75] bg-[#F7F8FA] p-3.5">
                <dt className="font-mono text-[10px] font-semibold uppercase tracking-wider text-[#646B75]">
                  Pending Materials
                </dt>
                <dd className="mt-1.5 font-mono text-2xl font-bold tabular-nums text-[#0F1115]">
                  {trainer.pendingMaterialsCount}
                </dd>
              </div>
              <div className="rounded-xl border border-[#D7DCE2] border-t-2 border-t-[#0F1115] bg-[#F7F8FA] p-3.5">
                <dt className="font-mono text-[10px] font-semibold uppercase tracking-wider text-[#646B75]">
                  Active Cohort Trainees
                </dt>
                <dd className="mt-1.5 font-mono text-2xl font-bold tabular-nums text-[#0F1115]">
                  {trainer.activeTraineesCount}
                </dd>
              </div>
              <div className="rounded-xl border border-emerald-200 border-t-2 border-t-[#047857] bg-emerald-50/70 p-3.5">
                <dt className="font-mono text-[10px] font-semibold uppercase tracking-wider text-[#047857]">
                  Published Active MCQs
                </dt>
                <dd className="mt-1.5 font-mono text-2xl font-bold tabular-nums text-[#047857]">
                  {activeQuestions}
                </dd>
              </div>
            </dl>
          ) : learner ? (
            <dl className="mt-6 grid grid-cols-2 gap-3.5 border-t border-[#E2E6EC] pt-5 sm:grid-cols-3 lg:grid-cols-5">
              <div className="rounded-xl border border-[#D7DCE2] border-t-2 border-t-[#0F1115] bg-[#F7F8FA] p-3.5">
                <dt className="font-mono text-[10px] font-semibold uppercase tracking-wider text-[#646B75]">
                  Readiness
                </dt>
                <dd className="mt-1.5 font-mono text-2xl font-bold tabular-nums text-[#0F1115]">
                  {learner.readinessPercent}%
                </dd>
              </div>
              <div className="rounded-xl border border-emerald-200 border-t-2 border-t-[#047857] bg-emerald-50/60 p-3.5">
                <dt className="font-mono text-[10px] font-semibold uppercase tracking-wider text-[#047857]">
                  Benchmarks Met
                </dt>
                <dd className="mt-1.5 font-mono text-2xl font-bold tabular-nums text-[#047857]">
                  {learner.metCount} / {learner.totalBenchmarks}
                </dd>
              </div>
              <div className="rounded-xl border border-red-200 border-t-2 border-t-[#B91C1C] bg-red-50/60 p-3.5">
                <dt className="font-mono text-[10px] font-semibold uppercase tracking-wider text-[#B91C1C]">
                  Critical Gaps
                </dt>
                <dd className="mt-1.5 font-mono text-2xl font-bold tabular-nums text-[#B91C1C]">
                  {learner.criticalGaps}
                </dd>
              </div>
              <div className="rounded-xl border border-amber-200 border-t-2 border-t-[#B45309] bg-amber-50/60 p-3.5">
                <dt className="font-mono text-[10px] font-semibold uppercase tracking-wider text-[#B45309]">
                  Diagnostics Needed
                </dt>
                <dd className="mt-1.5 font-mono text-2xl font-bold tabular-nums text-[#B45309]">
                  {learner.diagnosticsNeeded}
                </dd>
              </div>
              <div className="rounded-xl border border-[#FF5A1F]/30 border-t-2 border-t-[#FF5A1F] bg-[#FFE1D3]/45 p-3.5">
                <dt className="font-mono text-[10px] font-semibold uppercase tracking-wider text-[#B8380B]">
                  IDP Completed
                </dt>
                <dd className="mt-1.5 font-mono text-2xl font-bold tabular-nums text-[#B8380B]">
                  {learner.idpCompleted} / {learner.idpTotal}
                </dd>
              </div>
            </dl>
          ) : null}
        </section>

        <DashboardSectionTabs tabs={tabs} />

        <div className="flex flex-col gap-8">
        {/* ===== SECTION: GAPS & DIAGNOSTICS ===== */}
        <section
          id={isAdmin ? "inspect-official" : "gaps"}
          aria-labelledby="gaps-heading"
          className={`scroll-mt-16 space-y-5 ${
            isTrainer || isAdmin ? "order-3 border-t border-slate-200 pt-8" : "order-1"
          }`}
        >
          <div className="flex flex-wrap items-end justify-between gap-3">
            <div>
              <h2 id="gaps-heading" className="font-serif text-2xl font-normal tracking-tight text-[#0F1115]">
                {m.headingGaps}
              </h2>
              <p className="mt-0.5 text-sm text-slate-600">
                Deterministic benchmark evaluation for{" "}
                <span className="font-semibold text-slate-900">{subject.fullName}</span> (
                {subject.designation} · {subject.cadre} · {subject.divisionCode}) across all 4
                FRAC domains and 3 statutory lenses.
              </p>
            </div>
            <dl className="flex flex-wrap gap-3 text-xs font-mono tabular-nums">
              <div className="rounded border border-slate-200 bg-white px-3 py-1.5">
                <dt className="inline text-slate-600">Readiness </dt>
                <dd className="inline font-bold text-slate-900">{summary.readinessPercent}%</dd>
              </div>
              <div className="rounded border border-slate-200 bg-white px-3 py-1.5">
                <dt className="inline text-slate-600">Met </dt>
                <dd className="inline font-bold text-emerald-800">
                  {summary.metCount}/{summary.totalBenchmarks}
                </dd>
              </div>
              <div className="rounded border border-slate-200 bg-white px-3 py-1.5">
                <dt className="inline text-slate-600">Critical </dt>
                <dd className="inline font-bold text-red-800">{summary.criticalCount}</dd>
              </div>
            </dl>
          </div>

          {canInspectOthers && officials.length > 0 && (
            <div
              className="flex flex-wrap items-center gap-2 rounded-xl border border-[#D7DCE2] bg-white p-3"
              role="navigation"
              aria-label="Inspect official gap profile"
            >
              <span className="font-mono text-[10px] font-semibold uppercase tracking-wider text-[#646B75]">
                Inspect Official:
              </span>
              {officials.map((o) => {
                const isSelected = o.id === subject.id;
                const hash = isAdmin ? "#inspect-official" : "#gaps";
                return (
                  <Link
                    key={o.id}
                    href={`/dashboard?userId=${encodeURIComponent(o.id)}${hash}`}
                    aria-current={isSelected ? "true" : undefined}
                    className={`rounded-full px-3 py-1 text-xs font-medium transition-colors ${
                      isSelected
                        ? "bg-[#0F1115] text-white"
                        : "border border-[#D7DCE2] bg-[#F7F8FA] text-[#2A2E35] hover:border-[#0F1115]"
                    }`}
                  >
                    {o.fullName} ({o.division.code})
                  </Link>
                );
              })}
            </div>
          )}

          <div className="grid grid-cols-1 gap-4 xl:grid-cols-2">
            <DomainProficiencyChart data={domainProfile} />
            <LensPriorityChart
              byLens={summary.byLens}
              priorityDistribution={priorityDistribution}
            />
          </div>

          <GapDiagnosticsTable
            items={summary.items}
            locale={locale}
            canTakeDiagnostic={subject.id === session.id}
            subjectDesignation={subject.designation}
            subjectCadre={subject.cadre}
          />
        </section>

        {/* ===== SECTION: WORKFORCE & ROLE ANALYTICS (TRAINER / ADMIN) ===== */}
        {(trainer || admin) && (
          <section
            id="analytics"
            aria-labelledby="analytics-heading"
            className={`scroll-mt-16 space-y-6 ${isTrainer || isAdmin ? "order-1" : "order-2 border-t border-slate-200 pt-8"}`}
          >
            <div>
              <h2
                id="analytics-heading"
                className="font-serif text-2xl font-normal tracking-tight text-[#0F1115]"
              >
                {m.headingAnalytics}
              </h2>
              <p className="mt-0.5 text-sm text-slate-600">
                Live PostgreSQL workforce metrics scoped to {session.role} ({session.divisionCode}{" "}
                · {session.cadre}).
              </p>
            </div>

            {admin && heatmapMatrix && (
              <div className="space-y-4">
                <h3 className="text-sm font-bold uppercase tracking-wide text-slate-700">
                  Cross-Division Workforce Intelligence
                </h3>
                <dl className="grid grid-cols-2 gap-4 sm:grid-cols-4">
                  <div className="rounded-lg border border-slate-200 bg-white p-4">
                    <dt className="text-[11px] font-semibold uppercase tracking-wide text-slate-600">
                      Active Officials
                    </dt>
                    <dd className="mt-1 font-mono text-2xl font-bold tabular-nums text-slate-900">
                      {admin.totalOfficials}
                    </dd>
                  </div>
                  <div className="rounded-lg border border-slate-200 bg-white p-4">
                    <dt className="text-[11px] font-semibold uppercase tracking-wide text-slate-600">
                      Evidence Ledger Rows
                    </dt>
                    <dd className="mt-1 font-mono text-2xl font-bold tabular-nums text-slate-900">
                      {admin.totalEvidenceRows}
                    </dd>
                  </div>
                  <div className="rounded-lg border border-slate-200 bg-white p-4">
                    <dt className="text-[11px] font-semibold uppercase tracking-wide text-slate-600">
                      Pre/Post Training Lift
                    </dt>
                    <dd className="mt-1 font-mono text-2xl font-bold tabular-nums text-emerald-800">
                      {admin.lift.avgLiftLevels >= 0 ? "+" : ""}
                      {admin.lift.avgLiftLevels}L
                    </dd>
                    <dd className="text-[11px] text-slate-600">
                      {admin.lift.pairedObservations} paired observation
                      {admin.lift.pairedObservations === 1 ? "" : "s"}
                    </dd>
                  </div>
                  <div className="rounded-lg border border-slate-200 bg-white p-4">
                    <dt className="text-[11px] font-semibold uppercase tracking-wide text-slate-600">
                      Baseline → Post Avg
                    </dt>
                    <dd className="mt-1 font-mono text-xl font-bold tabular-nums text-slate-900">
                      L{admin.lift.avgBaselineLevel} → L{admin.lift.avgPostLevel}
                    </dd>
                  </div>
                </dl>

                <DivisionHeatmapMatrix matrix={heatmapMatrix} />

                <div className="grid grid-cols-1 gap-4 xl:grid-cols-2">
                  <TpacCapacityChart rows={admin.tpacForecast} />
                  <TpacNominationTable
                    rows={admin.tpacForecast}
                    rankingsByBatch={admin.tpacNominationRankings}
                  />
                </div>

                {/* Course Effectiveness / High-Completion Low-Mastery Table */}
                <div className="overflow-x-auto rounded-lg border border-slate-200 bg-white">
                  <div className="border-b border-slate-200 px-4 py-3">
                    <h4 className="text-sm font-bold text-slate-900">
                      Course Effectiveness (High-Completion / Low-Mastery Monitor)
                    </h4>
                    <p className="text-xs text-slate-600">
                      Flags completed courses where subsequent verified diagnostic mastery averages below 65%.
                    </p>
                  </div>
                  <table className="min-w-full divide-y divide-slate-200 text-left text-xs">
                    <thead className="bg-slate-50 font-semibold uppercase tracking-wide text-slate-600">
                      <tr>
                        <th scope="col" className="px-4 py-2.5">Course</th>
                        <th scope="col" className="px-4 py-2.5">Source</th>
                        <th scope="col" className="px-4 py-2.5">Competency</th>
                        <th scope="col" className="px-4 py-2.5 text-right">Completions</th>
                        <th scope="col" className="px-4 py-2.5 text-right">Avg Post Mastery</th>
                        <th scope="col" className="px-4 py-2.5">Status</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {admin.courseEffectiveness.length === 0 ? (
                        <tr>
                          <td colSpan={6} className="px-4 py-8 text-center text-slate-600">
                            No completed courses recorded yet.
                          </td>
                        </tr>
                      ) : (
                        admin.courseEffectiveness.map((c) => (
                          <tr key={c.catalogItemId} className="hover:bg-slate-50">
                            <td className="px-4 py-2.5 font-semibold text-slate-900">
                              {c.courseTitle}
                            </td>
                            <td className="px-4 py-2.5 font-mono text-slate-600">{c.source}</td>
                            <td className="px-4 py-2.5 font-mono text-slate-700">
                              {c.competencyCode}
                            </td>
                            <td className="px-4 py-2.5 text-right font-mono tabular-nums">
                              {c.completionCount}
                            </td>
                            <td className="px-4 py-2.5 text-right font-mono font-bold tabular-nums">
                              {c.avgPostMasteryPercent !== null
                                ? `${c.avgPostMasteryPercent}% (${c.verifiedAttemptCount})`
                                : "—"}
                            </td>
                            <td className="px-4 py-2.5">
                              <span
                                className={`inline-flex rounded border px-2 py-0.5 font-mono text-[10px] font-bold ${
                                  c.status === "LOW_MASTERY_AFTER_COMPLETION"
                                    ? "border-red-200 bg-red-50 text-red-800"
                                    : c.status === "EFFECTIVE"
                                      ? "border-emerald-200 bg-emerald-50 text-emerald-900"
                                      : "border-amber-200 bg-amber-50 text-amber-900"
                                }`}
                              >
                                {c.status}
                              </span>
                            </td>
                          </tr>
                        ))
                      )}
                    </tbody>
                  </table>
                </div>
              </div>
            )}

            {trainer && (
              <div id="operations" className="scroll-mt-16 space-y-4">
                <h3 className="text-sm font-bold uppercase tracking-wide text-slate-700">
                  Trainer Operations &amp; Question Bank Governance
                </h3>

                <QuestionBankChart
                  questionsByStatus={trainer.questionsByStatus}
                  telemetryHealthSummary={trainer.telemetryHealthSummary}
                />

                <div className="grid grid-cols-1 gap-4 xl:grid-cols-2">
                  <CohortWeakCompetenciesChart items={trainer.weakCompetencies} />

                  <div className="space-y-4">
                    <div className="overflow-x-auto rounded-lg border border-slate-200 bg-white">
                      <div className="border-b border-slate-200 px-4 py-3">
                        <h4 className="text-sm font-bold text-slate-900">
                          Cohort Weak Competencies Register
                        </h4>
                      </div>
                      <table className="min-w-full divide-y divide-slate-200 text-left text-xs">
                        <thead className="bg-slate-50 font-semibold uppercase tracking-wide text-slate-600">
                          <tr>
                            <th scope="col" className="px-4 py-2.5">Competency</th>
                            <th scope="col" className="px-4 py-2.5 text-right">Attempts</th>
                            <th scope="col" className="px-4 py-2.5 text-right">Avg Score</th>
                            <th scope="col" className="px-4 py-2.5 text-right">Fail Rate</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-slate-100">
                          {trainer.weakCompetencies.length === 0 ? (
                            <tr>
                              <td colSpan={4} className="px-4 py-6 text-center text-slate-600">
                                No diagnostic or exam attempts recorded yet.
                              </td>
                            </tr>
                          ) : (
                            trainer.weakCompetencies.map((wc) => (
                              <tr key={wc.code} className="hover:bg-slate-50">
                                <td className="px-4 py-2">
                                  <span className="font-mono font-semibold text-slate-900">
                                    {wc.code}
                                  </span>{" "}
                                  <span className="text-slate-700">{wc.nameEn}</span>
                                </td>
                                <td className="px-4 py-2 text-right font-mono tabular-nums">
                                  {wc.attempts}
                                </td>
                                <td className="px-4 py-2 text-right font-mono font-bold tabular-nums">
                                  {wc.avgScorePercent}%
                                </td>
                                <td className="px-4 py-2 text-right font-mono tabular-nums text-red-800">
                                  {wc.failureRatePercent}%
                                </td>
                              </tr>
                            ))
                          )}
                        </tbody>
                      </table>
                    </div>

                    <div className="overflow-x-auto rounded-lg border border-slate-200 bg-white">
                      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200 px-4 py-3">
                        <h4 className="text-sm font-bold text-slate-900">
                          Recent Material Ingestion Jobs
                        </h4>
                        {trainer.materialsByStatus.length > 0 && (
                          <p className="font-mono text-[11px] text-slate-600">
                            Materials:{" "}
                            {trainer.materialsByStatus
                              .map((mat) => `${mat.status} ${mat.count}`)
                              .join(" · ")}
                          </p>
                        )}
                      </div>
                      <table className="min-w-full divide-y divide-slate-200 text-left text-xs">
                        <thead className="bg-slate-50 font-semibold uppercase tracking-wide text-slate-600">
                          <tr>
                            <th scope="col" className="px-4 py-2">Job</th>
                            <th scope="col" className="px-4 py-2">Status</th>
                            <th scope="col" className="px-4 py-2 text-right">Attempts</th>
                            <th scope="col" className="px-4 py-2 text-right">Created</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-slate-100">
                          {trainer.recentJobs.length === 0 ? (
                            <tr>
                              <td colSpan={4} className="px-4 py-6 text-center text-slate-600">
                                No material ingestion jobs queued yet.
                              </td>
                            </tr>
                          ) : (
                            trainer.recentJobs.map((j) => (
                              <tr key={j.id} className="hover:bg-slate-50">
                                <td className="px-4 py-2 font-mono font-semibold text-slate-900">
                                  {j.jobType}
                                </td>
                                <td className="px-4 py-2 font-mono text-slate-700">{j.status}</td>
                                <td className="px-4 py-2 text-right font-mono tabular-nums">
                                  {j.attempts}
                                </td>
                                <td className="px-4 py-2 text-right font-mono tabular-nums text-slate-600">
                                  {j.createdAt.slice(0, 10)}
                                </td>
                              </tr>
                            ))
                          )}
                        </tbody>
                      </table>
                    </div>
                  </div>
                </div>
              </div>
            )}
          </section>
        )}

        {/* ===== SECTION: RECENT ACTIVITY & QUICK NAVIGATION ===== */}
        {!isTrainer && !isAdmin && learner && (
        <section
          id="activity"
          aria-labelledby="activity-heading"
          className="order-3 scroll-mt-16 space-y-4 border-t border-slate-200 pt-8"
        >
          <h2 id="activity-heading" className="text-lg font-bold tracking-tight text-slate-900">
            Recent Assessment Activity &amp; Workflows
          </h2>

          <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
            <div className="rounded-lg border border-slate-200 bg-white p-5">
              <h3 className="text-sm font-bold text-slate-900">Recent Diagnostic History</h3>
              {learner.diagnosticAttempts.length === 0 ? (
                <p className="mt-3 text-xs text-slate-600">
                  No diagnostic attempts recorded yet. Select a competency in the register above to
                  verify your baseline proficiency.
                </p>
              ) : (
                <ul className="mt-3 divide-y divide-slate-100 text-xs">
                  {learner.diagnosticAttempts.map((attempt) => (
                    <li
                      key={attempt.id}
                      className="flex flex-wrap items-center justify-between gap-2 py-2"
                    >
                      <span className="font-mono font-semibold text-slate-900">
                        {attempt.competencyCode}
                      </span>
                      <span className="font-mono tabular-nums text-slate-600">
                        {attempt.submittedAt.slice(0, 10)}
                      </span>
                      <span className="font-mono font-bold tabular-nums text-emerald-800">
                        L{attempt.derivedLevel} ({attempt.scorePercent}%)
                      </span>
                    </li>
                  ))}
                </ul>
              )}
            </div>

            <div className="rounded-lg border border-slate-200 bg-white p-5">
              <h3 className="text-sm font-bold text-slate-900">Recent Governed Exam Attempts</h3>
              {learner.examAttempts.length === 0 ? (
                <p className="mt-3 text-xs text-slate-600">
                  No governed exam attempts recorded yet.
                </p>
              ) : (
                <ul className="mt-3 divide-y divide-slate-100 text-xs">
                  {learner.examAttempts.map((attempt) => (
                    <li
                      key={attempt.id}
                      className="flex flex-wrap items-center justify-between gap-2 py-2"
                    >
                      <span className="font-semibold text-slate-900">{attempt.title}</span>
                      <span className="font-mono tabular-nums text-slate-600">
                        {attempt.submittedAt.slice(0, 10)}
                      </span>
                      <span className="font-mono font-bold tabular-nums text-blue-900">
                        {attempt.scorePercent}%
                      </span>
                    </li>
                  ))}
                </ul>
              )}
            </div>
          </div>

          <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
            <Link
              href="/competencies"
              className="rounded-lg border border-slate-200 bg-white p-4 hover:border-blue-800"
            >
              <p className="text-[11px] font-semibold uppercase tracking-wide text-blue-900">
                Ledger
              </p>
              <h3 className="mt-1 text-sm font-bold text-slate-900">Competency Matrix</h3>
              <p className="mt-1 text-xs text-slate-600">
                Inspect verified L1–L5 proficiency levels, validity windows, and evidence history.
              </p>
            </Link>

            <Link
              href="/assessments"
              className="rounded-lg border border-slate-200 bg-white p-4 hover:border-blue-800"
            >
              <p className="text-[11px] font-semibold uppercase tracking-wide text-blue-900">
                Assessments
              </p>
              <h3 className="mt-1 text-sm font-bold text-slate-900">
                Governed Exams &amp; Materials
              </h3>
              <p className="mt-1 text-xs text-slate-600">
                {trainer
                  ? `${draftQuestions} DRAFT awaiting SME review · ${activeQuestions} ACTIVE live.`
                  : "Take SME-approved competency assessments with citation-linked explanations."}
              </p>
            </Link>

            <Link
              href="/catalog"
              className="rounded-lg border border-slate-200 bg-white p-4 hover:border-blue-800"
            >
              <p className="text-[11px] font-semibold uppercase tracking-wide text-blue-900">
                Library
              </p>
              <h3 className="mt-1 text-sm font-bold text-slate-900">Learning Library</h3>
              <p className="mt-1 text-xs text-slate-600">
                Browse iGOT courses, NSSTA TPAC batches, verified video lectures, and approved study
                manuals.
              </p>
            </Link>
          </div>
        </section>
        )}
        </div>
      </div>
    </AppShell>
  );
}
