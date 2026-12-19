import Link from "next/link";
import { redirect } from "next/navigation";
import { getCurrentSession } from "@/lib/auth/session";
import { MESSAGES } from "@/lib/i18n/messages";
import { getActiveLocale } from "@/lib/i18n/server";
import { listCatalogItems } from "@/modules/catalog-igot";
import { AppShell } from "@/components/app-shell";

export default async function CatalogPage() {
  const session = await getCurrentSession();
  if (!session) redirect("/login");

  const locale = await getActiveLocale(session.preferredLang);
  const m = MESSAGES[locale];
  const items = await listCatalogItems(session);

  return (
    <AppShell user={session} locale={locale} activePath="/catalog">
      <div className="space-y-6">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div>
            <h1 className="text-2xl font-bold tracking-tight text-slate-900">
              {m.headingCatalog}
            </h1>
            <p className="mt-1 text-sm text-slate-600">
              Normalized registry of iGOT Karmayogi self-paced modules and NSSTA TPAC scheduled
              batches mapped to MoSPI FRAC competencies.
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

        <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
          {items.map((item) => (
            <article key={item.id} className="rounded-lg border border-slate-200 bg-white p-5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="font-mono text-xs font-semibold text-slate-600">
                  {item.externalId}
                </span>
                <span
                  className={`rounded border px-2 py-0.5 text-[11px] font-semibold ${
                    item.source === "NSSTA_TPAC"
                      ? "border-indigo-200 bg-indigo-50 text-indigo-800"
                      : "border-emerald-200 bg-emerald-50 text-emerald-900"
                  }`}
                >
                  {item.source === "NSSTA_TPAC" ? "NSSTA TPAC" : "iGOT Karmayogi"}
                </span>
              </div>

              <h2 className="mt-2 text-base font-bold text-slate-900">
                {locale === "hi" ? item.titleHi : item.titleEn}
              </h2>
              <p className="mt-1 text-xs text-slate-600">{item.description}</p>

              <dl className="mt-3 flex flex-wrap gap-4 text-xs text-slate-700">
                <div>
                  <dt className="inline font-semibold">Duration:</dt>{" "}
                  <dd className="inline font-mono">{item.durationHours}h</dd>
                </div>
                <div>
                  <dt className="inline font-semibold">Level:</dt>{" "}
                  <dd className="inline font-mono">L{item.difficultyLevel}</dd>
                </div>
                <div>
                  <dt className="inline font-semibold">Format:</dt>{" "}
                  <dd className="inline">{item.deliveryFormat}</dd>
                </div>
                {item.enrollmentStatus && (
                  <div className="font-semibold text-emerald-800">{item.enrollmentStatus}</div>
                )}
              </dl>

              <div className="mt-3 flex flex-wrap gap-1.5">
                {item.mappings.map((m) => (
                  <span
                    key={`${item.id}-${m.competencyCode}`}
                    className="rounded bg-slate-100 px-2 py-0.5 font-mono text-[11px] text-slate-800"
                  >
                    {m.competencyCode} → L{m.grantsLevel}
                  </span>
                ))}
              </div>

              {item.prerequisiteCodes.length > 0 && (
                <p className="mt-2 text-xs text-amber-800">
                  Prerequisites:{" "}
                  <span className="font-mono">{item.prerequisiteCodes.join(", ")}</span>
                </p>
              )}

              {item.batches.length > 0 && (
                <div className="mt-3 rounded border border-slate-200 bg-slate-50 p-2.5 text-xs">
                  {item.batches.map((b) => (
                    <div key={b.id} className="flex flex-wrap justify-between gap-2">
                      <span className="font-mono font-semibold text-slate-800">{b.batchCode}</span>
                      <span className="text-slate-600">{b.location}</span>
                      <span className="font-mono text-slate-700">
                        Seats: {b.seatsBooked}/{b.seatCapacity}
                      </span>
                    </div>
                  ))}
                </div>
              )}
            </article>
          ))}
        </div>
      </div>
    </AppShell>
  );
}
