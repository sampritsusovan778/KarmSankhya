import Link from "next/link";
import { redirect } from "next/navigation";
import { getCurrentSession } from "@/lib/auth/session";
import { MESSAGES } from "@/lib/i18n/messages";
import { getActiveLocale } from "@/lib/i18n/server";
import { listCatalogItems, listLibraryResources } from "@/modules/catalog-igot";
import { listCompetencyOntology } from "@/modules/competency";
import { AppShell } from "@/components/app-shell";
import { AdminCatalogModal } from "@/components/admin-catalog-modal";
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

  const isAdmin = session.role === "ADMIN";
  const [{ resources, competencies }, ontology, allCourses] = await Promise.all([
    listLibraryResources(session, {
      tab,
      competency: params.competency,
      q: params.q,
      item: params.item,
    }),
    isAdmin ? listCompetencyOntology(session) : Promise.resolve([]),
    isAdmin ? listCatalogItems(session) : Promise.resolve([]),
  ]);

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
          <div className="flex flex-wrap gap-2">
            {isAdmin && (
              <>
                <AdminCatalogModal
                  competencies={ontology.map((c) => ({
                    id: c.id,
                    code: c.code,
                    nameEn: c.nameEn,
                  }))}
                  courses={allCourses
                    .filter((c) => c.resourceType === "COURSE" || c.resourceType === "TPAC_BATCH")
                    .map((c) => ({
                      id: c.id,
                      externalId: c.externalId,
                      titleEn: c.titleEn,
                    }))}
                />
                <Link
                  href="/catalog/sync"
                  className="rounded border border-slate-300 bg-white px-3.5 py-2 text-xs font-semibold text-slate-800 hover:bg-slate-100"
                >
                  {m.actionSyncConsole}
                </Link>
              </>
            )}
            <Link
              href="/idp"
              className="rounded border border-slate-300 bg-white px-3.5 py-2 text-xs font-semibold text-slate-800 hover:bg-slate-100"
            >
              {isAdmin ? m.navTraineeIdpOversight : m.actionOpenIdp}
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
