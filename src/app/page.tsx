import Link from "next/link";
import { redirect } from "next/navigation";
import { ShieldCheck, Layers, Database, FileText, Sparkles, BarChart3 } from "lucide-react";
import { getCurrentSession } from "@/lib/auth/session";
import { MESSAGES } from "@/lib/i18n/messages";
import { getActiveLocale } from "@/lib/i18n/server";
import { AppShell } from "@/components/app-shell";

const MODULES = [
  {
    name: "Identity, RBAC/ABAC & Audit",
    path: "src/modules/identity",
    phase: "Phase 1 — Active",
    status: "active",
    icon: ShieldCheck,
    summary: "OIDC/SAML-ready local auth, division/cadre-scoped RBAC/ABAC, and immutable audit trail.",
  },
  {
    name: "FRAC Competency & Evidence Ledger",
    path: "src/modules/competency",
    phase: "Phase 2 — Planned",
    status: "planned",
    icon: Layers,
    summary: "4-domain MoSPI ontology, L1–L5 rubrics, HRMS CSV/JSON import, weighted ledger, gap engine.",
  },
  {
    name: "Unified Catalog, iGOT Adapter & IDP",
    path: "src/modules/catalog-igot",
    phase: "Phase 4 — Planned",
    status: "planned",
    icon: Database,
    summary: "Normalized iGOT & NSSTA TPAC registry, idempotent sync/webhook harness, IDP generator.",
  },
  {
    name: "Ingestion & Governed MCQ Engine",
    path: "src/modules/assessment-ai",
    phase: "Phase 5 — Planned",
    status: "planned",
    icon: FileText,
    summary: "PDF/DOCX/PPTX/transcript parser into pgvector, two-stage cited MCQ generation & SME review.",
  },
  {
    name: "Scoped RAG Study Copilot",
    path: "src/modules/copilot",
    phase: "Phase 6 — Planned",
    status: "planned",
    icon: Sparkles,
    summary: "Citation-enforced Q&A bound strictly to APPROVED ingested training materials.",
  },
  {
    name: "Workforce Readiness Analytics",
    path: "src/modules/analytics",
    phase: "Phase 6 — Planned",
    status: "planned",
    icon: BarChart3,
    summary: "Learner, Trainer, and Admin dashboards with heatmap, TPAC seat demand, and lift metrics.",
  },
] as const;

export default async function HomePage() {
  const session = await getCurrentSession();
  if (!session) {
    redirect("/login");
  }

  const locale = await getActiveLocale(session.preferredLang);
  const m = MESSAGES[locale];

  return (
    <AppShell user={session} locale={locale} activePath="/">
      <div className="space-y-8">
        <section className="rounded-xl border border-slate-200 bg-white p-6">
          <div className="flex flex-wrap items-start justify-between gap-4">
            <div>
              <span className="inline-flex items-center rounded-full bg-blue-50 px-2.5 py-0.5 text-xs font-semibold text-blue-900">
                {m.phaseBadge}
              </span>
              <h1 className="mt-2 text-2xl font-bold tracking-tight text-slate-900">
                {m.welcome}, {locale === "hi" && session.fullNameHi ? session.fullNameHi : session.fullName}
              </h1>
              <p className="mt-1 text-sm text-slate-600">{m.tagline}</p>
            </div>
            {session.role === "ADMIN" && (
              <Link
                href="/audit"
                className="rounded-md bg-blue-900 px-4 py-2 text-sm font-semibold text-white hover:bg-blue-950"
              >
                {m.navAudit}
              </Link>
            )}
          </div>

          <dl className="mt-6 grid grid-cols-1 gap-4 border-t border-slate-100 pt-5 sm:grid-cols-3">
            <div className="rounded-lg bg-slate-50 p-3">
              <dt className="text-xs font-medium uppercase tracking-wide text-slate-500">{m.role}</dt>
              <dd className="mt-1 text-sm font-semibold text-slate-900">{session.role}</dd>
            </div>
            <div className="rounded-lg bg-slate-50 p-3">
              <dt className="text-xs font-medium uppercase tracking-wide text-slate-500">{m.division}</dt>
              <dd className="mt-1 text-sm font-semibold text-slate-900">
                {locale === "hi" ? session.divisionNameHi : session.divisionNameEn} ({session.divisionCode})
              </dd>
            </div>
            <div className="rounded-lg bg-slate-50 p-3">
              <dt className="text-xs font-medium uppercase tracking-wide text-slate-500">{m.cadre}</dt>
              <dd className="mt-1 text-sm font-semibold text-slate-900">
                {session.cadre} · {session.designation}
              </dd>
            </div>
          </dl>
        </section>

        <section aria-labelledby="architecture-heading">
          <h2 id="architecture-heading" className="mb-4 text-lg font-semibold text-slate-900">
            Modular Monolith Roadmap
          </h2>
          <div className="grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-3">
            {MODULES.map((mod) => {
              const Icon = mod.icon;
              return (
                <article
                  key={mod.path}
                  className={`rounded-xl border p-5 ${
                    mod.status === "active"
                      ? "border-blue-300 bg-white"
                      : "border-slate-200 bg-white/80"
                  }`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <Icon
                      className={`h-5 w-5 ${mod.status === "active" ? "text-blue-900" : "text-slate-400"}`}
                      aria-hidden="true"
                    />
                    <span
                      className={`rounded-full px-2 py-0.5 text-[11px] font-semibold ${
                        mod.status === "active"
                          ? "bg-emerald-50 text-emerald-800"
                          : "bg-slate-100 text-slate-600"
                      }`}
                    >
                      {mod.phase}
                    </span>
                  </div>
                  <h3 className="mt-3 text-sm font-bold text-slate-900">{mod.name}</h3>
                  <p className="mt-1 text-xs leading-relaxed text-slate-600">{mod.summary}</p>
                  <p className="mt-3 font-mono text-[11px] text-slate-500">{mod.path}</p>
                </article>
              );
            })}
          </div>
        </section>
      </div>
    </AppShell>
  );
}
