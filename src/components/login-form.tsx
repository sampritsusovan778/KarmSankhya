"use client";

import { useRouter } from "next/navigation";
import { useState, type FormEvent } from "react";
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
          <label htmlFor="email" className="block text-sm font-medium text-slate-800">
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
            className="mt-1 block w-full rounded-md border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 shadow-xs"
          />
        </div>

        <div>
          <label htmlFor="password" className="block text-sm font-medium text-slate-800">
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
            className="mt-1 block w-full rounded-md border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 shadow-xs"
          />
        </div>

        {error && (
          <div role="alert" className="rounded-md border border-red-300 bg-red-50 px-3 py-2 text-sm text-red-800">
            {error}
          </div>
        )}

        <button
          type="submit"
          disabled={loading}
          className="w-full rounded-md bg-blue-900 px-4 py-2.5 text-sm font-semibold text-white hover:bg-blue-950 disabled:opacity-60"
        >
          {loading ? "..." : messages.signIn}
        </button>
      </form>

      {showDemoAccounts && (
        <div className="rounded-md border border-slate-200 bg-slate-50 p-3">
          <p className="text-xs font-semibold uppercase tracking-wide text-slate-600">
            {messages.demoAccountsTitle}
          </p>
          <p className="mt-1 text-xs text-slate-600">
            Password: <code className="rounded bg-white px-1 py-0.5 font-mono text-slate-900">Sankhya@2026</code>
          </p>
          <ul className="mt-2 space-y-1.5">
            {DEMO_ACCOUNTS.map((acct) => (
              <li key={acct.email}>
                <button
                  type="button"
                  onClick={() => {
                    setEmail(acct.email);
                    setPassword("Sankhya@2026");
                  }}
                  className="flex w-full items-center justify-between rounded border border-slate-200 bg-white px-2.5 py-1.5 text-left text-xs hover:border-blue-700"
                >
                  <span className="font-medium text-slate-900">{acct.email}</span>
                  <span className="rounded bg-slate-100 px-1.5 py-0.5 font-semibold text-slate-700">
                    {acct.role} · {acct.scope}
                  </span>
                </button>
              </li>
            ))}
          </ul>
        </div>
      )}
    </div>
  );
}
