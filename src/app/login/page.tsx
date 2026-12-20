import Link from "next/link";
import { redirect } from "next/navigation";
import { CheckCircle2, ArrowLeft } from "lucide-react";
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
  const isHi = locale === "hi";
  const showDemoAccounts = process.env.NODE_ENV !== "production";

  const guarantees = isHi
    ? [
        {
          title: "अपरिवर्तनीय साक्ष्य बही",
          desc: "स्रोत-भारित दक्षता साक्ष्य, वैधता अवधि एवं लेन-देन ऑडिट लॉग।",
        },
        {
          title: "नियतात्मक अंतराल इंजन",
          desc: "वर्तमान भूमिका, प्रभाग आदेश एवं करियर मानकों पर सटीक अंतराल गणना।",
        },
        {
          title: "SME-नियंत्रित निरीक्षित मूल्यांकन",
          desc: "उद्धरण-आधारित प्रश्न बैंक एवं पूर्णतः स्थानीय ब्राउज़र प्रॉक्टरिंग।",
        },
      ]
    : [
        {
          title: "Append-Only Evidence Ledger",
          desc: "Source-weighted proficiency entries with validity windows and transactional audit logs.",
        },
        {
          title: "Deterministic Gap Engine",
          desc: "Exact evaluation across current role, divisional mandate, and progression benchmarks.",
        },
        {
          title: "SME-Governed Proctoring",
          desc: "Citation-linked assessment items backed by 100% client-side camera & lockdown checks.",
        },
      ];

  return (
    <div className="flex min-h-screen flex-col bg-[#EEF0F2]">
      <div
        className="h-0.5 w-full bg-gradient-to-r from-[#FF5A1F] via-white to-[#047857]"
        aria-hidden="true"
      />

      <header className="mx-auto flex w-full max-w-5xl items-center justify-between px-4 py-5 sm:px-6">
        <Link
          href="/"
          className="inline-flex items-center gap-2 text-xs font-medium text-[#646B75] transition-colors hover:text-[#0F1115]"
        >
          <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
          <span>{isHi ? "मुख्य पृष्ठ" : "Back to overview"}</span>
        </Link>
        <LanguageToggle locale={locale} label={m.languageLabel} />
      </header>

      <main className="mx-auto flex w-full max-w-5xl flex-1 items-center px-4 pb-12 pt-2 sm:px-6">
        <div className="grid w-full grid-cols-1 gap-5 lg:grid-cols-12">
          {/* Left Editorial Panel */}
          <section className="flex flex-col justify-between rounded-2xl bg-[#0F1115] p-8 text-white lg:col-span-6">
            <div>
              <div className="flex items-center gap-2.5">
                <span
                  className="flex h-8 w-8 items-center justify-center rounded-lg bg-[#FF5A1F] font-mono text-xs font-semibold text-white"
                  aria-hidden="true"
                >
                  SK
                </span>
                <span className="font-mono text-[11px] uppercase tracking-[0.14em] text-slate-300">
                  MoSPI · DIID · NSSTA
                </span>
              </div>

              <h1 className="mt-8 font-serif text-4xl font-normal leading-[1.08] tracking-tight sm:text-5xl">
                {isHi ? (
                  <>
                    आधिकारिक सांख्यिकी
                    <br />
                    <em className="italic text-[#FF5A1F]">कौशल बुद्धिमत्ता।</em>
                  </>
                ) : (
                  <>
                    Official Statistical
                    <br />
                    <em className="italic text-[#FF5A1F]">Skill Intelligence.</em>
                  </>
                )}
              </h1>

              <p className="mt-4 max-w-md text-sm leading-relaxed text-slate-300">
                {m.tagline}
              </p>

              <ul className="mt-8 space-y-4">
                {guarantees.map((g) => (
                  <li key={g.title} className="flex items-start gap-3">
                    <CheckCircle2
                      className="mt-0.5 h-4 w-4 shrink-0 text-[#FF5A1F]"
                      aria-hidden="true"
                    />
                    <div>
                      <p className="text-sm font-semibold text-white">{g.title}</p>
                      <p className="mt-0.5 text-xs leading-relaxed text-slate-400">
                        {g.desc}
                      </p>
                    </div>
                  </li>
                ))}
              </ul>
            </div>

            <div className="mt-10 flex flex-wrap items-center justify-between gap-2 border-t border-white/10 pt-4 font-mono text-[10px] uppercase tracking-wider text-slate-400">
              <span>FRAC v1 · pgvector</span>
              <span>WCAG 2.1 AA · EN / हिन्दी</span>
            </div>
          </section>

          {/* Right Sign-In Panel */}
          <section className="flex flex-col justify-center rounded-2xl border border-[#D7DCE2] bg-white p-8 lg:col-span-6">
            <div className="mb-6">
              <p className="font-mono text-[11px] font-medium uppercase tracking-[0.12em] text-[#FF5A1F]">
                {isHi ? "प्रमाणीकरण सीमा" : "Role-Scoped Access"}
              </p>
              <h2 className="mt-1 font-serif text-3xl font-normal tracking-tight text-[#0F1115]">
                {m.signIn}
              </h2>
              <p className="mt-1 text-xs text-[#646B75]">
                {isHi
                  ? "अपने आधिकारिक MoSPI / NSSTA / DIID क्रेडेंशियल दर्ज करें।"
                  : "Enter your official MoSPI, NSSTA, or DIID credentials to continue."}
              </p>
            </div>

            <LoginForm messages={m} showDemoAccounts={showDemoAccounts} />

            <p className="mt-6 border-t border-[#E2E6EC] pt-3.5 font-mono text-[10px] leading-relaxed text-[#646B75]">
              {m.authBoundaryNote}
            </p>
          </section>
        </div>
      </main>
    </div>
  );
}
