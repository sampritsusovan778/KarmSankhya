"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { LogOut } from "lucide-react";

export function LogoutButton({ label }: { label: string }) {
  const router = useRouter();
  const [loading, setLoading] = useState(false);

  async function handleLogout() {
    setLoading(true);
    try {
      await fetch("/api/auth/logout", { method: "POST" });
      router.push("/login");
      router.refresh();
    } finally {
      setLoading(false);
    }
  }

  return (
    <button
      type="button"
      onClick={handleLogout}
      disabled={loading}
      className="inline-flex cursor-pointer items-center gap-1.5 rounded-full border border-[#D7DCE2] bg-white px-3 py-1.5 text-xs font-semibold text-[#0F1115] transition-colors hover:border-[#0F1115] hover:bg-[#F7F8FA] disabled:opacity-60"
    >
      <LogOut className="h-3.5 w-3.5 text-[#646B75]" aria-hidden="true" />
      <span>{label}</span>
    </button>
  );
}
