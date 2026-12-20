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
    <div
      role="group"
      aria-label={label}
      className="inline-flex rounded-full border border-[#D7DCE2] bg-[#F7F8FA] p-0.5 font-mono text-[11px] font-medium"
    >
      <button
        type="button"
        onClick={() => switchLocale("en")}
        disabled={busy}
        aria-pressed={locale === "en"}
        className={`cursor-pointer rounded-full px-2.5 py-1 transition-colors ${
          locale === "en"
            ? "bg-[#0F1115] text-white"
            : "text-[#646B75] hover:text-[#0F1115]"
        }`}
      >
        EN
      </button>
      <button
        type="button"
        onClick={() => switchLocale("hi")}
        disabled={busy}
        aria-pressed={locale === "hi"}
        className={`cursor-pointer rounded-full px-2.5 py-1 transition-colors ${
          locale === "hi"
            ? "bg-[#0F1115] text-white"
            : "text-[#646B75] hover:text-[#0F1115]"
        }`}
      >
        हिन्दी
      </button>
    </div>
  );
}
