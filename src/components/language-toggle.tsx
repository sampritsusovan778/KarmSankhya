"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import type { Locale } from "@/lib/i18n/messages";

export function LanguageToggle({ locale, label }: { locale: Locale; label: string }) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);

  async function switchLocale(next: Locale) {
    if (next === locale || busy) return;
    setBusy(true);
    try {
      await fetch("/api/locale", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ locale: next }),
      });
      router.refresh();
    } finally {
      setBusy(false);
    }
  }

  return (
    <div role="group" aria-label={label} className="inline-flex rounded-md border border-slate-300 bg-white p-0.5 text-xs font-medium">
      <button
        type="button"
        onClick={() => switchLocale("en")}
        disabled={busy}
        aria-pressed={locale === "en"}
        className={`rounded px-2.5 py-1 transition-colors ${
          locale === "en" ? "bg-blue-900 text-white" : "text-slate-700 hover:bg-slate-100"
        }`}
      >
        EN
      </button>
      <button
        type="button"
        onClick={() => switchLocale("hi")}
        disabled={busy}
        aria-pressed={locale === "hi"}
        className={`rounded px-2.5 py-1 transition-colors ${
          locale === "hi" ? "bg-blue-900 text-white" : "text-slate-700 hover:bg-slate-100"
        }`}
      >
        हिन्दी
      </button>
    </div>
  );
}
