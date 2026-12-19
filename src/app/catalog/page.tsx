import Link from "next/link";
import { redirect } from "next/navigation";
import { getCurrentSession } from "@/lib/auth/session";
import { MESSAGES } from "@/lib/i18n/messages";
import { getActiveLocale } from "@/lib/i18n/server";
import { listLibraryResources } from "@/modules/catalog-igot";
import { AppShell } from "@/components/app-shell";
import { LibraryBrowser } from "@/components/library-browser";

export default async function CatalogLibraryPage({
  searchParams,
}: {
  searchParams: Promise<{ tab?: string; competency?: string; q?: string; item?: string }>;
}) {
  const session = await getCurrentSession();
  if (!session) redirect("/login");

  const locale = await getActiveLocale(session.preferredLang);
  const m = MESSAGES[locale];
  const params = await searchParams;
  const tabRaw = params.tab;
  const tab =
    tabRaw === "courses" || tabRaw === "lectures" || tabRaw === "materials" ? tabRaw : "all";

  const { resources, competencies } = await listLibraryResources(session, {
    tab,
    competency: params.competency,
    q: params.q,
    item: params.item,
  });

  return (
    <AppShell user={session} locale={locale} activePath="/catalog">
      <div className="space-y-6">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div>
            <h1 className="text-2xl font-bold tracking-tight text-slate-900">
              {m.headingCatalog}
            </h1>
            <p className="mt-1 text-sm text-slate-600">
              Single unified library combining iGOT Karmayogi courses, NSSTA TPAC batches, verified
              video lectures, open-access manuals, and approved trainer materials.
            </p>
          </div>
          <div className="flex gap-2">
            {session.role === "ADMIN" && (
              <Link
                href="/catalog/sync"
                className="rounded border border-slate-300 bg-white px-4 py-2 text-sm font-semibold text-slate-800 hover:bg-slate-100"
              >
                {m.actionSyncConsole}
              </Link>
            )}
            <Link
              href="/idp"
              className="rounded bg-blue-900 px-4 py-2 text-sm font-semibold text-white hover:bg-blue-950"
            >
              {m.actionOpenIdp}
            </Link>
          </div>
        </div>

        <LibraryBrowser
          resources={resources}
          competencies={competencies}
          initialTab={tab}
          initialCompetency={params.competency ?? ""}
          initialQuery={params.q ?? ""}
          locale={locale}
        />
      </div>
    </AppShell>
  );
}
