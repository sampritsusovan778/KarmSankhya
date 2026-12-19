import { redirect } from "next/navigation";
import { getCurrentSession } from "@/lib/auth/session";
import { MESSAGES } from "@/lib/i18n/messages";
import { getActiveLocale } from "@/lib/i18n/server";
import { AppShell } from "@/components/app-shell";
import { CopilotPanel } from "@/components/copilot-panel";

export default async function CopilotPage() {
  const session = await getCurrentSession();
  if (!session) redirect("/login");

  const locale = await getActiveLocale(session.preferredLang);
  const m = MESSAGES[locale];

  return (
    <AppShell user={session} locale={locale} activePath="/copilot">
      <div className="mx-auto max-w-4xl space-y-6">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900">
            {m.headingCopilot}
          </h1>
          <p className="mt-1 text-sm text-slate-600">
            Citation-enforced Q&amp;A strictly scoped to{" "}
            <code className="font-mono text-xs">APPROVED</code> ingested MoSPI/NSSTA training
            materials.
          </p>
        </div>
        <CopilotPanel />
      </div>
    </AppShell>
  );
}
