"use client";

import { useRouter } from "next/navigation";
import { useState, type FormEvent } from "react";
import { ArrowRight } from "lucide-react";
import type { Messages } from "@/lib/i18n/messages";

const DEMO_ACCOUNTS = [
  { role: "OFFICIAL", email: "ananya.rao@mospi.gov.in", scope: "NAD / ISS" },
  { role: "OFFICIAL", email: "rohan.kulkarni@mospi.gov.in", scope: "SDRD / SSS" },
  { role: "TRAINER", email: "meera.iyer@nssta.gov.in", scope: "NSSTA / ISS" },
  { role: "ADMIN", email: "vikram.sharma@diid.gov.in", scope: "DIID / ISS" },
];

export function LoginForm({
  messages,
  showDemoAccounts,
}: {
  messages: Messages;
  showDemoAccounts: boolean;
}) {
  const router = useRouter();
  const [email, setEmail] = useState(showDemoAccounts ? "vikram.sharma@diid.gov.in" : "");
  const [password, setPassword] = useState(showDemoAccounts ? "Sankhya@2026" : "");
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  async function handleSubmit(event: FormEvent) {
    event.preventDefault();
    setError(null);
    setLoading(true);
    try {
      const response = await fetch("/api/auth/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email, password }),
      });
      if (!response.ok) {
        setError(messages.invalidCredentials);
        return;
      }
      router.push("/dashboard");
      router.refresh();
    } catch {
      setError(messages.invalidCredentials);
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="space-y-6">
      <form onSubmit={handleSubmit} className="space-y-4" noValidate>
        <div>
          <label htmlFor="email" className="block text-xs font-semibold text-[#2A2E35]">
            {messages.email}
          </label>
          <input
            id="email"
            name="email"
            type="email"
            required
            autoComplete="username"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            className="mt-1.5 block w-full rounded-lg border border-[#D7DCE2] bg-[#F7F8FA] px-3.5 py-2.5 text-sm text-[#0F1115] transition-colors focus:border-[#0F1115] focus:bg-white"
          />
        </div>

        <div>
          <label htmlFor="password" className="block text-xs font-semibold text-[#2A2E35]">
            {messages.password}
          </label>
          <input
            id="password"
            name="password"
            type="password"
            required
            autoComplete="current-password"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            className="mt-1.5 block w-full rounded-lg border border-[#D7DCE2] bg-[#F7F8FA] px-3.5 py-2.5 text-sm text-[#0F1115] transition-colors focus:border-[#0F1115] focus:bg-white"
          />
        </div>

        {error && (
          <div
            role="alert"
            className="rounded-lg border border-red-300 bg-red-50 px-3.5 py-2.5 text-xs font-medium text-[#B91C1C]"
          >
            {error}
          </div>
        )}

        <button
          type="submit"
          disabled={loading}
          className="sk-btn-hot w-full cursor-pointer px-5 py-2.5 text-sm"
        >
          <span>{loading ? "..." : messages.signIn}</span>
          {!loading && <ArrowRight className="h-4 w-4" aria-hidden="true" />}
        </button>
      </form>

      {showDemoAccounts && (
        <div className="rounded-xl border border-[#D7DCE2] bg-[#F7F8FA] p-3.5">
          <div className="flex items-center justify-between gap-2">
            <p className="font-mono text-[10px] font-semibold uppercase tracking-widest text-[#646B75]">
              {messages.demoAccountsTitle}
            </p>
            <code className="rounded border border-[#D7DCE2] bg-white px-1.5 py-0.5 font-mono text-[10px] text-[#0F1115]">
              Sankhya@2026
            </code>
          </div>
          <ul className="mt-2.5 space-y-1.5">
            {DEMO_ACCOUNTS.map((acct) => {
              const selected = email === acct.email;
              return (
                <li key={acct.email}>
                  <button
                    type="button"
                    onClick={() => {
                      setEmail(acct.email);
                      setPassword("Sankhya@2026");
                    }}
                    className={`flex w-full cursor-pointer items-center justify-between rounded-lg border px-3 py-1.5 text-left text-xs transition-colors ${
                      selected
                        ? "border-[#FF5A1F] bg-[#FFE1D3]/45 text-[#0F1115]"
                        : "border-[#D7DCE2] bg-white text-[#2A2E35] hover:border-[#0F1115]"
                    }`}
                  >
                    <span className="truncate font-mono text-[11px] font-medium">
                      {acct.email}
                    </span>
                    <span
                      className={`ml-2 shrink-0 rounded-full px-2 py-0.5 font-mono text-[9px] font-semibold ${
                        acct.role === "ADMIN"
                          ? "bg-[#FFE1D3] text-[#B8380B]"
                          : acct.role === "TRAINER"
                            ? "bg-[#0F1115] text-white"
                            : "bg-[#EEF0F2] text-[#2A2E35]"
                      }`}
                    >
                      {acct.role} · {acct.scope}
                    </span>
                  </button>
                </li>
              );
            })}
          </ul>
        </div>
      )}
    </div>
  );
}
