"use client";

import { useEffect, useState } from "react";

export interface DashboardTabItem {
  id: string;
  label: string;
  badge?: string;
}

export function DashboardSectionTabs({
  tabs,
}: {
  tabs: DashboardTabItem[];
}) {
  const [activeId, setActiveId] = useState<string>(tabs[0]?.id ?? "overview");

  useEffect(() => {
    const syncFromHash = () => {
      const hash = window.location.hash.replace(/^#/, "");
      if (hash && tabs.some((t) => t.id === hash)) {
        setActiveId(hash);
      }
    };
    syncFromHash();
    window.addEventListener("hashchange", syncFromHash);
    return () => window.removeEventListener("hashchange", syncFromHash);
  }, [tabs]);

  const handleJump = (id: string) => {
    setActiveId(id);
    const el = document.getElementById(id);
    if (el) {
      el.scrollIntoView({ behavior: "auto", block: "start" });
      window.history.replaceState(null, "", `#${id}`);
    }
  };

  return (
    <div
      className="sticky top-0 z-10 -mx-1 border-b border-slate-200 bg-slate-50/95 px-1 py-2"
      role="navigation"
      aria-label="Overview section navigation"
    >
      <div className="flex flex-wrap items-center gap-2">
        {tabs.map((tab) => {
          const isActive = activeId === tab.id;
          return (
            <a
              key={tab.id}
              href={`#${tab.id}`}
              aria-current={isActive ? "location" : undefined}
              onClick={(e) => {
                e.preventDefault();
                handleJump(tab.id);
              }}
              className={`inline-flex items-center gap-1.5 rounded-md border px-3 py-1.5 text-xs font-semibold transition-colors ${
                isActive
                  ? "border-blue-900 bg-blue-900 text-white"
                  : "border-slate-300 bg-white text-slate-800 hover:bg-slate-100"
              }`}
            >
              <span>{tab.label}</span>
              {tab.badge && (
                <span
                  className={`rounded px-1.5 py-0.5 font-mono text-[10px] tabular-nums ${
                    isActive
                      ? "bg-blue-800 text-blue-50"
                      : "bg-slate-100 text-slate-700"
                  }`}
                >
                  {tab.badge}
                </span>
              )}
            </a>
          );
        })}
      </div>
    </div>
  );
}
