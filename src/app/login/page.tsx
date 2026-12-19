import { redirect } from "next/navigation";
import { getCurrentSession } from "@/lib/auth/session";
import { MESSAGES } from "@/lib/i18n/messages";
import { getActiveLocale } from "@/lib/i18n/server";
import { LanguageToggle } from "@/components/language-toggle";
import { LoginForm } from "@/components/login-form";

export default async function LoginPage() {
  const session = await getCurrentSession();
  if (session) {
    redirect("/dashboard");
  }

  const locale = await getActiveLocale();
  const m = MESSAGES[locale];
  const showDemoAccounts = process.env.NODE_ENV !== "production";

  return (
    <div className="flex min-h-screen flex-col bg-slate-50">
      <div className="h-1 w-full bg-gradient-to-r from-amber-600 via-white to-emerald-700" aria-hidden="true" />
      <main className="mx-auto flex w-full max-w-md flex-1 flex-col justify-center px-4 py-12">
        <div className="mb-6 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-md bg-blue-900 text-sm font-bold text-white" aria-hidden="true">
              SK
            </div>
            <div>
              <h1 className="text-xl font-bold tracking-tight text-slate-900">{m.appName}</h1>
              <p className="text-xs font-medium text-slate-600">MoSPI · DIID · NSSTA</p>
            </div>
          </div>
          <LanguageToggle locale={locale} label={m.languageLabel} />
        </div>

        <section className="rounded-xl border border-slate-200 bg-white p-6 shadow-xs">
          <p className="mb-5 text-sm leading-relaxed text-slate-700">{m.tagline}</p>
          <LoginForm messages={m} showDemoAccounts={showDemoAccounts} />
          <p className="mt-5 border-t border-slate-100 pt-3 text-xs text-slate-500">
            {m.authBoundaryNote}
          </p>
        </section>
      </main>
    </div>
  );
}
