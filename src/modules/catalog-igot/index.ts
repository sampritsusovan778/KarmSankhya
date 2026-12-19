/**
 * Phase 4 module boundary: Unified iGOT/TPAC catalog, Sunbird/iGOT adapter,
 * PG reconciliation queue, and constraint-aware IDP generator.
 */
export const CATALOG_SOURCES = ["IGOT_KARMAYOGI", "NSSTA_TPAC"] as const;
export type CatalogSource = (typeof CATALOG_SOURCES)[number];
