import Link from "next/link";
import type { SessionUser } from "@/lib/auth/types";
import { MESSAGES, type Locale } from "@/lib/i18n/messages";
import { LanguageToggle } from "./language-toggle";
import { LogoutButton } from "./logout-button";
import { NavDrawer, type NavDrawerSection } from "./nav-drawer";

interface AppShellProps {
  user: SessionUser;
  locale: Locale;
  activePath: string;
  children: React.ReactNode;
}

const ROUTE_BREADCRUMBS: Record<string, string> = {
  "/dashboard": "overview",
  "/competencies": "competencies",
  "/competencies/benchmarks": "benchmarks",
  "/competencies/import": "hrms-import",
  "/catalog": "library",
  "/catalog/sync": "sync-jobs",
  "/idp": "idp",
  "/assessments": "assessments",
  "/assessments/exam": "proctored-exam",
  "/assessments/review": "sme-audit",
  "/admin/users": "directory",
  "/audit": "audit-trail",
};

const ROLE_BADGE_STYLES: Record<SessionUser["role"], string> = {
  OFFICIAL: "border-[#D7DCE2] bg-[#F7F8FA] text-[#0F1115]",
  TRAINER: "border-slate-300 bg-slate-900 text-white",
  ADMIN: "border-[#FF5A1F]/40 bg-[#FFE1D3] text-[#B8380B]",
};

export function AppShell({ user, locale, activePath, children }: AppShellProps) {
  const m = MESSAGES[locale];

  const sections: NavDrawerSection[] =
    user.role === "ADMIN"
      ? [
          {
            label: m.navGroupIntelligence,
            items: [
              { href: "/dashboard", label: m.navCommandOverview },
              { href: "/admin/users", label: m.navWorkforceDirectory },
              { href: "/competencies/benchmarks", label: m.navBenchmarksImport },
            ],
          },
          {
            label: m.navGroupContent,
            items: [
              { href: "/catalog", label: m.navLibraryBatches },
              { href: "/assessments/review", label: m.navSmeIntegrityAudit },
              { href: "/assessments", label: m.navMaterialStudioShort },
              { href: "/idp", label: m.navTraineeIdpOversight },
            ],
          },
          {
            label: m.navGroupSystem,
            items: [
              { href: "/catalog/sync", label: m.navSyncJobs },
              { href: "/audit", label: m.navAudit },
            ],
          },
        ]
      : user.role === "TRAINER"
        ? [
            {
              items: [
                { href: "/dashboard", label: m.navOverview },
                { href: "/competencies", label: m.navTraineeCompetencies },
                { href: "/assessments", label: m.navMaterialStudio },
                { href: "/assessments/review", label: m.navSmeReview },
                { href: "/idp", label: m.navIdpVerification },
                { href: "/catalog", label: m.navCatalog },
              ],
            },
          ]
        : [
            {
              items: [
                { href: "/dashboard", label: m.navOverview },
                { href: "/competencies", label: m.navCompetencies },
                { href: "/catalog", label: m.navCatalog },
                { href: "/idp", label: m.navIdp },
                { href: "/assessments", label: m.navAssessments },
              ],
            },
          ];

  const breadcrumb = ROUTE_BREADCRUMBS[activePath] ?? activePath.replace(/^\//, "");

  return (
    <div className="min-h-screen bg-[#EEF0F2] text-[#0F1115]">
      <a
        href="#main-content"
        className="sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-4 focus:z-50 focus:rounded-full focus:bg-[#FF5A1F] focus:px-4 focus:py-2 focus:text-sm focus:font-semibold focus:text-white"
      >
        {m.skipToContent}
      </a>

      <div
        className="h-0.5 w-full bg-gradient-to-r from-[#FF5A1F] via-white to-[#047857]"
        aria-hidden="true"
      />

      <header className="sticky top-0 z-30 border-b border-[#D7DCE2] bg-white/95 backdrop-blur-sm">
        <div className="mx-auto flex h-14 max-w-7xl items-center justify-between gap-4 px-4 sm:px-6">
          <div className="flex min-w-0 items-center gap-3">
            <NavDrawer
              sections={sections}
              appName={m.appName}
              activePath={activePath}
            />
            <Link
              href="/dashboard"
              className="flex shrink-0 items-center gap-2.5"
            >
              <span
                className="flex h-8 w-8 items-center justify-center rounded-lg bg-[#0F1115] font-mono text-xs font-semibold text-white"
                aria-hidden="true"
              >
                SK
              </span>
              <span className="text-sm font-semibold tracking-tight text-[#0F1115]">
                {m.appName}
              </span>
            </Link>
            <span
              className="hidden h-4 w-px bg-[#D7DCE2] sm:inline-block"
              aria-hidden="true"
            />
            <span className="hidden truncate rounded-full border border-[#D7DCE2] bg-[#F7F8FA] px-2.5 py-0.5 font-mono text-[11px] font-medium text-[#646B75] sm:inline-flex">
              /{breadcrumb}
            </span>
          </div>

          <div className="flex shrink-0 items-center gap-2.5">
            <LanguageToggle locale={locale} label={m.languageLabel} />
            <div className="hidden items-center gap-2 md:flex">
              <div className="text-right leading-tight">
                <p className="text-xs font-semibold text-[#0F1115]">
                  {locale === "hi" && user.fullNameHi ? user.fullNameHi : user.fullName}
                </p>
                <p className="font-mono text-[10px] text-[#646B75]">
                  {user.divisionCode} · {user.cadre}
                </p>
              </div>
              <span
                className={`rounded-full border px-2 py-0.5 font-mono text-[10px] font-semibold tracking-wide ${ROLE_BADGE_STYLES[user.role]}`}
              >
                {user.role}
              </span>
            </div>
            <LogoutButton label={m.signOut} />
          </div>
        </div>
      </header>

      <main id="main-content" className="mx-auto max-w-7xl px-4 py-7 sm:px-6 sm:py-8">
        {children}
      </main>
    </div>
  );
}
