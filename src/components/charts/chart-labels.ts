import type { GapPriority } from "@/modules/competency/gap-domain";

export const SK_CHART_THEME = {
  ink: "#0F1115",
  saffron: "#FF5A1F",
  saffronSoft: "#FDBA74",
  slate: "#64748B",
  emerald: "#047857",
  amber: "#D97706",
  crimson: "#B91C1C",
  grid: "#E2E6EC",
  border: "#D7DCE2",
  axisTick: "#4B525C",
  cursor: "#F1F3F6",
} as const;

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
  CRITICAL: SK_CHART_THEME.crimson,
  HIGH: SK_CHART_THEME.saffron,
  MEDIUM: SK_CHART_THEME.ink,
  LOW: SK_CHART_THEME.slate,
  MET: SK_CHART_THEME.emerald,
};

export const PRIORITY_BADGE_STYLES: Record<GapPriority, string> = {
  CRITICAL: "border-red-300 bg-red-50 text-[#B91C1C]",
  HIGH: "border-[#FF5A1F]/40 bg-[#FFE1D3] text-[#B8380B]",
  MEDIUM: "border-[#D7DCE2] bg-[#F7F8FA] text-[#0F1115]",
  LOW: "border-[#D7DCE2] bg-white text-[#646B75]",
  MET: "border-emerald-300 bg-emerald-50 text-[#047857]",
};

export function formatDomainShort(domain: string): string {
  return DOMAIN_LABELS[domain]?.short ?? domain.replaceAll("_", " ");
}

export function formatDomainFull(domain: string): string {
  return DOMAIN_LABELS[domain]?.full ?? domain.replaceAll("_", " ");
}
