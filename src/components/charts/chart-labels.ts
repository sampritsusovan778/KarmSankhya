import type { GapPriority } from "@/modules/competency/gap-domain";

export const DOMAIN_LABELS: Record<string, { short: string; full: string }> = {
  STATISTICAL: { short: "Statistical", full: "Statistical" },
  TECHNICAL: { short: "Technical", full: "Technical" },
  DIGITAL_GOVERNANCE: { short: "Digital Gov.", full: "Digital Governance" },
  BEHAVIOURAL_MANAGERIAL: {
    short: "Behavioural",
    full: "Behavioural & Managerial",
  },
};

export const LENS_LABELS: Record<string, { short: string; full: string }> = {
  CURRENT_ROLE: { short: "Current Role", full: "Current Role" },
  DIVISIONAL_MANDATE: {
    short: "Div. Mandate",
    full: "Divisional Mandate",
  },
  CAREER_PROGRESSION: {
    short: "Career Prog.",
    full: "Career Progression",
  },
};

export const PRIORITY_COLORS: Record<GapPriority, string> = {
  CRITICAL: "#b91c1c",
  HIGH: "#b45309",
  MEDIUM: "#1d4ed8",
  LOW: "#475569",
  MET: "#047857",
};

export const PRIORITY_BADGE_STYLES: Record<GapPriority, string> = {
  CRITICAL: "border-red-300 bg-red-50 text-red-900",
  HIGH: "border-amber-300 bg-amber-50 text-amber-900",
  MEDIUM: "border-blue-300 bg-blue-50 text-blue-900",
  LOW: "border-slate-300 bg-slate-100 text-slate-800",
  MET: "border-emerald-300 bg-emerald-50 text-emerald-900",
};

export function formatDomainShort(domain: string): string {
  return DOMAIN_LABELS[domain]?.short ?? domain.replaceAll("_", " ");
}

export function formatDomainFull(domain: string): string {
  return DOMAIN_LABELS[domain]?.full ?? domain.replaceAll("_", " ");
}
