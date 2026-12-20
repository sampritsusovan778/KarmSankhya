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
      className="sticky top-14 z-20 -mx-1 border-b border-[#D7DCE2] bg-[#EEF0F2]/95 px-1 py-2.5 backdrop-blur-sm"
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
              className={`inline-flex items-center gap-1.5 rounded-full border px-3.5 py-1.5 text-xs font-semibold transition-colors ${
                isActive
                  ? "border-[#0F1115] bg-[#0F1115] text-white"
                  : "border-[#D7DCE2] bg-white text-[#2A2E35] hover:border-[#0F1115]"
              }`}
            >
              <span>{tab.label}</span>
              {tab.badge && (
                <span
                  className={`rounded-full px-1.5 py-0.5 font-mono text-[10px] tabular-nums ${
                    isActive
                      ? "bg-[#FF5A1F] text-white"
                      : "bg-[#EEF0F2] text-[#646B75]"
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
