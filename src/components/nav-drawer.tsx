"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { createPortal } from "react-dom";
import {
  BookOpen,
  Compass,
  FileCheck2,
  Layers,
  LayoutDashboard,
  Menu,
  RefreshCw,
  ScrollText,
  ShieldCheck,
  SlidersHorizontal,
  Users,
  X,
  type LucideIcon,
} from "lucide-react";

export interface NavDrawerItem {
  href: string;
  label: string;
}

export interface NavDrawerSection {
  label?: string;
  items: NavDrawerItem[];
}

interface NavDrawerProps {
  primaryItems?: NavDrawerItem[];
  adminItems?: NavDrawerItem[];
  adminSectionLabel?: string;
  sections?: NavDrawerSection[];
  appName: string;
  activePath: string;
}

const ROUTE_ICONS: Record<string, LucideIcon> = {
  "/dashboard": LayoutDashboard,
  "/competencies": Layers,
  "/competencies/benchmarks": SlidersHorizontal,
  "/competencies/import": SlidersHorizontal,
  "/catalog": BookOpen,
  "/catalog/sync": RefreshCw,
  "/idp": Compass,
  "/assessments": FileCheck2,
  "/assessments/review": ShieldCheck,
  "/admin/users": Users,
  "/audit": ScrollText,
};

export function NavDrawer({
  primaryItems = [],
  adminItems = [],
  adminSectionLabel = "Administration",
  sections,
  appName,
  activePath,
}: NavDrawerProps) {
  const [open, setOpen] = useState(false);
  const [mounted, setMounted] = useState(false);

  useEffect(() => {
    setMounted(true);
  }, []);

  useEffect(() => {
    if (!open) return;

    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";

    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        setOpen(false);
      }
    };
    window.addEventListener("keydown", onKeyDown);

    return () => {
      document.body.style.overflow = previousOverflow;
      window.removeEventListener("keydown", onKeyDown);
    };
  }, [open]);

  const resolvedSections: NavDrawerSection[] =
    sections && sections.length > 0
      ? sections
      : [
          ...(primaryItems.length > 0 ? [{ items: primaryItems }] : []),
          ...(adminItems.length > 0
            ? [{ label: adminSectionLabel, items: adminItems }]
            : []),
        ];

  const drawerPortal =
    mounted && open
      ? createPortal(
          <div
            className="fixed inset-0 z-50"
            role="dialog"
            aria-modal="true"
            aria-label="Site navigation"
          >
            <button
              type="button"
              aria-label="Close navigation backdrop"
              onClick={() => setOpen(false)}
              className="fixed inset-0 z-40 cursor-pointer bg-[#0F1115]/45 backdrop-blur-[1px]"
            />

            <aside
              id="primary-nav-drawer"
              className="sk-drawer-enter fixed inset-y-0 left-0 z-50 flex h-dvh w-72 max-w-[85vw] flex-col border-r border-[#D7DCE2] bg-white shadow-2xl"
            >
              <div className="shrink-0">
                <div
                  className="h-0.5 w-full bg-gradient-to-r from-[#FF5A1F] via-white to-[#047857]"
                  aria-hidden="true"
                />
                <div className="flex items-center justify-between border-b border-[#D7DCE2] px-4 py-3.5">
                  <div className="flex items-center gap-2.5">
                    <span
                      className="flex h-8 w-8 items-center justify-center rounded-lg bg-[#0F1115] font-mono text-xs font-semibold text-white"
                      aria-hidden="true"
                    >
                      SK
                    </span>
                    <div>
                      <p className="text-sm font-semibold tracking-tight text-[#0F1115]">
                        {appName}
                      </p>
                      <p className="font-mono text-[10px] uppercase tracking-wider text-[#646B75]">
                        MoSPI · DIID · NSSTA
                      </p>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => setOpen(false)}
                    aria-label="Close navigation menu"
                    className="inline-flex h-8 w-8 cursor-pointer items-center justify-center rounded-lg border border-[#D7DCE2] text-[#2A2E35] hover:border-[#0F1115] hover:bg-[#F7F8FA]"
                  >
                    <X className="h-4 w-4" aria-hidden="true" />
                  </button>
                </div>
              </div>

              <nav
                aria-label="Primary navigation"
                className="flex-1 overflow-y-auto px-3 py-4"
              >
                {resolvedSections.map((section, idx) => (
                  <div
                    key={section.label ?? `section-${idx}`}
                    className={idx > 0 ? "mt-5 border-t border-[#E2E6EC] pt-4" : ""}
                  >
                    {section.label && (
                      <p className="mb-2 px-3 font-mono text-[10px] font-semibold uppercase tracking-widest text-[#646B75]">
                        {section.label}
                      </p>
                    )}
                    <ul className="space-y-1">
                      {section.items.map((item) => {
                        const active = activePath === item.href;
                        const Icon = ROUTE_ICONS[item.href] ?? LayoutDashboard;
                        return (
                          <li key={item.href}>
                            <Link
                              href={item.href}
                              onClick={() => setOpen(false)}
                              aria-current={active ? "page" : undefined}
                              className={`flex items-center justify-between gap-2.5 rounded-full px-3.5 py-2 text-sm font-medium transition-colors ${
                                active
                                  ? "bg-[#0F1115] text-white"
                                  : "text-[#2A2E35] hover:bg-[#EEF0F2] hover:text-[#0F1115]"
                              }`}
                            >
                              <span className="flex items-center gap-2.5 truncate">
                                <Icon
                                  className={`h-4 w-4 shrink-0 ${
                                    active ? "text-[#FF5A1F]" : "text-[#646B75]"
                                  }`}
                                  aria-hidden="true"
                                />
                                <span className="truncate">{item.label}</span>
                              </span>
                              {active && (
                                <span
                                  className="h-1.5 w-1.5 shrink-0 rounded-full bg-[#FF5A1F]"
                                  aria-hidden="true"
                                />
                              )}
                            </Link>
                          </li>
                        );
                      })}
                    </ul>
                  </div>
                ))}
              </nav>

              <div className="mt-auto shrink-0 border-t border-[#D7DCE2] bg-[#F7F8FA] px-4 py-3 font-mono text-[10px] uppercase tracking-wider text-[#646B75]">
                WCAG 2.1 AA · EN / हिन्दी
              </div>
            </aside>
          </div>,
          document.body
        )
      : null;

  return (
    <>
      <button
        type="button"
        onClick={() => setOpen((prev) => !prev)}
        aria-expanded={open}
        aria-controls="primary-nav-drawer"
        aria-label={open ? "Close navigation menu" : "Open navigation menu"}
        className="inline-flex h-9 w-9 cursor-pointer items-center justify-center rounded-lg border border-[#D7DCE2] bg-white text-[#0F1115] transition-colors hover:border-[#0F1115] hover:bg-[#F7F8FA]"
      >
        {open ? (
          <X className="h-4.5 w-4.5" aria-hidden="true" />
        ) : (
          <Menu className="h-4.5 w-4.5" aria-hidden="true" />
        )}
      </button>

      {drawerPortal}
    </>
  );
}
