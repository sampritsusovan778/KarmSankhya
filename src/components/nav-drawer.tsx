"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { Menu, X } from "lucide-react";

export interface NavDrawerItem {
  href: string;
  label: string;
}

interface NavDrawerProps {
  primaryItems: NavDrawerItem[];
  adminItems: NavDrawerItem[];
  adminSectionLabel: string;
  appName: string;
  activePath: string;
}

export function NavDrawer({
  primaryItems,
  adminItems,
  adminSectionLabel,
  appName,
  activePath,
}: NavDrawerProps) {
  const [open, setOpen] = useState(false);

  useEffect(() => {
    if (!open) return;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        setOpen(false);
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [open]);

  return (
    <>
      <button
        type="button"
        onClick={() => setOpen((prev) => !prev)}
        aria-expanded={open}
        aria-controls="primary-nav-drawer"
        aria-label={open ? "Close navigation menu" : "Open navigation menu"}
        className="inline-flex h-9 w-9 items-center justify-center rounded-md border border-slate-300 bg-white text-slate-800 transition-colors hover:bg-slate-100"
      >
        {open ? <X className="h-5 w-5" aria-hidden="true" /> : <Menu className="h-5 w-5" aria-hidden="true" />}
      </button>

      {open && (
        <div
          className="fixed inset-0 z-50 flex"
          role="dialog"
          aria-modal="true"
          aria-label="Site navigation"
        >
          <button
            type="button"
            aria-label="Close navigation backdrop"
            onClick={() => setOpen(false)}
            className="fixed inset-0 bg-slate-950/45"
          />

          <nav
            id="primary-nav-drawer"
            aria-label="Primary navigation"
            className="relative z-10 flex h-full w-72 max-w-[85vw] flex-col border-r border-slate-200 bg-white shadow-xl"
          >
            <div className="flex items-center justify-between border-b border-slate-200 px-4 py-3.5">
              <div className="flex items-center gap-2.5">
                <span
                  className="flex h-8 w-8 items-center justify-center rounded-md bg-blue-900 text-xs font-bold text-white"
                  aria-hidden="true"
                >
                  SK
                </span>
                <div>
                  <p className="text-sm font-bold text-slate-900">{appName}</p>
                  <p className="text-[11px] text-slate-500">MoSPI · DIID · NSSTA</p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setOpen(false)}
                aria-label="Close navigation menu"
                className="inline-flex h-8 w-8 items-center justify-center rounded-md border border-slate-200 text-slate-700 hover:bg-slate-100"
              >
                <X className="h-4 w-4" aria-hidden="true" />
              </button>
            </div>

            <div className="flex-1 overflow-y-auto px-3 py-4">
              <ul className="space-y-1">
                {primaryItems.map((item) => {
                  const active = activePath === item.href;
                  return (
                    <li key={item.href}>
                      <Link
                        href={item.href}
                        onClick={() => setOpen(false)}
                        aria-current={active ? "page" : undefined}
                        className={`flex items-center rounded-md px-3 py-2 text-sm font-medium transition-colors ${
                          active
                            ? "bg-blue-900 text-white"
                            : "text-slate-800 hover:bg-slate-100"
                        }`}
                      >
                        {item.label}
                      </Link>
                    </li>
                  );
                })}
              </ul>

              {adminItems.length > 0 && (
                <div className="mt-5 border-t border-slate-200 pt-4">
                  <p className="mb-2 px-3 text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                    {adminSectionLabel}
                  </p>
                  <ul className="space-y-1">
                    {adminItems.map((item) => {
                      const active = activePath === item.href;
                      return (
                        <li key={item.href}>
                          <Link
                            href={item.href}
                            onClick={() => setOpen(false)}
                            aria-current={active ? "page" : undefined}
                            className={`flex items-center rounded-md px-3 py-2 text-sm font-medium transition-colors ${
                              active
                                ? "bg-blue-900 text-white"
                                : "text-slate-800 hover:bg-slate-100"
                            }`}
                          >
                            {item.label}
                          </Link>
                        </li>
                      );
                    })}
                  </ul>
                </div>
              )}
            </div>
          </nav>
        </div>
      )}
    </>
  );
}
