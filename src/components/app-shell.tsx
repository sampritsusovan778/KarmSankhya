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

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900">
      <a
        href="#main-content"
        className="sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-4 focus:z-50 focus:rounded focus:bg-blue-900 focus:px-4 focus:py-2 focus:text-sm focus:font-semibold focus:text-white"
      >
        {m.skipToContent}
      </a>

      <div
        className="h-1 w-full bg-gradient-to-r from-amber-600 via-white to-emerald-700"
        aria-hidden="true"
      />

      <header className="sticky top-0 z-30 border-b border-slate-200 bg-white">
        <div className="mx-auto flex max-w-7xl items-center justify-between gap-4 px-4 py-3 sm:px-6">
          <div className="flex items-center gap-3">
            <NavDrawer
              sections={sections}
              appName={m.appName}
              activePath={activePath}
            />
            <div
              className="flex h-9 w-9 items-center justify-center rounded-md bg-blue-900 text-sm font-bold text-white"
              aria-hidden="true"
            >
              SK
            </div>
            <div>
              <Link href="/dashboard" className="text-base font-bold tracking-tight text-slate-900">
                {m.appName}
              </Link>
              <p className="text-xs text-slate-600">MoSPI · DIID · NSSTA</p>
            </div>
          </div>

          <div className="flex items-center gap-3">
            <LanguageToggle locale={locale} label={m.languageLabel} />
            <div className="hidden text-right sm:block">
              <p className="text-xs font-semibold text-slate-900">
                {locale === "hi" && user.fullNameHi ? user.fullNameHi : user.fullName}
              </p>
              <p className="text-[11px] text-slate-600">
                {user.role} · {user.divisionCode} · {user.cadre}
              </p>
            </div>
            <LogoutButton label={m.signOut} />
          </div>
        </div>
      </header>

      <main id="main-content" className="mx-auto max-w-7xl px-4 py-8 sm:px-6">
        {children}
      </main>
    </div>
  );
}
