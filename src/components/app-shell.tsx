import Link from "next/link";
import type { SessionUser } from "@/lib/auth/types";
import { MESSAGES, type Locale } from "@/lib/i18n/messages";
import { LanguageToggle } from "./language-toggle";
import { LogoutButton } from "./logout-button";

interface AppShellProps {
  user: SessionUser;
  locale: Locale;
  activePath: string;
  children: React.ReactNode;
}

export function AppShell({ user, locale, activePath, children }: AppShellProps) {
  const m = MESSAGES[locale];

  const navItems = [
    { href: "/dashboard", label: m.navOverview, visible: true },
    { href: "/competencies", label: m.navCompetencies, visible: true },
    { href: "/gaps", label: "Gaps & Diagnostics", visible: true },
    { href: "/catalog", label: "Catalog", visible: true },
    { href: "/idp", label: "My IDP", visible: true },
    { href: "/assessments", label: m.navAssessments, visible: true },
    { href: "/copilot", label: m.navCopilot, visible: true },
    { href: "/analytics", label: "Analytics", visible: true },
    { href: "/audit", label: m.navAudit, visible: user.role === "ADMIN" },
  ].filter((item) => item.visible);

  const upcomingItems: Array<{ label: string; phase: string }> = [];

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900">
      <a
        href="#main-content"
        className="sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-4 focus:z-50 focus:rounded focus:bg-blue-900 focus:px-4 focus:py-2 focus:text-sm focus:font-semibold focus:text-white"
      >
        {m.skipToContent}
      </a>

      <div className="h-1 w-full bg-gradient-to-r from-amber-600 via-white to-emerald-700" aria-hidden="true" />

      <header className="border-b border-slate-200 bg-white">
        <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-4 px-4 py-3 sm:px-6">
          <div className="flex items-center gap-3">
            <div className="flex h-9 w-9 items-center justify-center rounded-md bg-blue-900 text-sm font-bold text-white" aria-hidden="true">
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

        <nav aria-label="Primary navigation" className="border-t border-slate-100 bg-slate-50/70">
          <div className="mx-auto flex max-w-7xl items-center gap-2 overflow-x-auto px-4 py-2 sm:px-6">
            {navItems.map((item) => {
              const active = activePath === item.href;
              return (
                <Link
                  key={item.href}
                  href={item.href}
                  aria-current={active ? "page" : undefined}
                  className={`whitespace-nowrap rounded-md px-3 py-1.5 text-sm font-medium transition-colors ${
                    active
                      ? "bg-blue-900 text-white"
                      : "text-slate-700 hover:bg-slate-200 hover:text-slate-900"
                  }`}
                >
                  {item.label}
                </Link>
              );
            })}
            <span className="mx-1 h-4 w-px bg-slate-300" aria-hidden="true" />
            {upcomingItems.map((item) => (
              <span
                key={item.label}
                title={`Planned in ${item.phase}`}
                className="whitespace-nowrap rounded-md px-3 py-1.5 text-sm font-medium text-slate-400"
              >
                {item.label}
              </span>
            ))}
          </div>
        </nav>
      </header>

      <main id="main-content" className="mx-auto max-w-7xl px-4 py-8 sm:px-6">
        {children}
      </main>
    </div>
  );
}
