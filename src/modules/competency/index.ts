/**
 * Phase 2 module boundary: FRAC Competency Ontology, role benchmarks,
 * HRMS CSV/JSON import, append-only Evidence Ledger, and Gap Engine.
 */
export const COMPETENCY_DOMAINS = [
  "STATISTICAL",
  "TECHNICAL",
  "DIGITAL_GOVERNANCE",
  "BEHAVIOURAL_MANAGERIAL",
] as const;

export type CompetencyDomain = (typeof COMPETENCY_DOMAINS)[number];
