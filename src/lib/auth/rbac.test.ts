import { describe, expect, it } from "vitest";
import { evaluateAccess } from "./rbac";

const official = {
  id: "u-off-1",
  email: "ananya.rao@mospi.gov.in",
  role: "OFFICIAL" as const,
  divisionId: "div-nad",
  divisionCode: "NAD",
  cadre: "ISS",
};
const nsstaTrainer = {
  id: "u-trn-1",
  email: "meera.iyer@nssta.gov.in",
  role: "TRAINER" as const,
  divisionId: "div-nssta",
  divisionCode: "NSSTA",
  cadre: "ISS",
};
const divisionalTrainer = {
  id: "u-trn-2",
  email: "div.trainer@mospi.gov.in",
  role: "TRAINER" as const,
  divisionId: "div-nad",
  divisionCode: "NAD",
  cadre: "ISS",
};
const admin = {
  id: "u-adm-1",
  email: "vikram.sharma@diid.gov.in",
  role: "ADMIN" as const,
  divisionId: "div-diid",
  divisionCode: "DIID",
  cadre: "ISS",
};

describe("RBAC/ABAC evaluateAccess", () => {
  it("allows OFFICIAL to view own competency and take assessments", () => {
    expect(evaluateAccess(official, "competency:read", { ownerId: official.id }).allowed).toBe(true);
    expect(evaluateAccess(official, "assessment:take", { divisionId: "div-nad" }).allowed).toBe(true);
  });

  it("denies OFFICIAL cross-division and admin-only actions", () => {
    expect(evaluateAccess(official, "competency:read", { divisionId: "div-sdrd" }).allowed).toBe(false);
    expect(evaluateAccess(official, "audit:read").allowed).toBe(false);
    expect(evaluateAccess(official, "assessment:review").allowed).toBe(false);
    expect(evaluateAccess(official, "competency:read", { cadre: "SSS" }).allowed).toBe(false);
  });

  it("allows NSSTA national faculty cross-division trainee access while denying admin actions", () => {
    expect(evaluateAccess(nsstaTrainer, "competency:read", { divisionId: "div-nad" }).allowed).toBe(true);
    expect(evaluateAccess(nsstaTrainer, "competency:read", { divisionId: "div-sdrd" }).allowed).toBe(true);
    expect(evaluateAccess(nsstaTrainer, "catalog:read", { divisionId: "div-nad" }).allowed).toBe(true);
    expect(evaluateAccess(nsstaTrainer, "assessment:review", { divisionId: "div-nad" }).allowed).toBe(true);
    expect(evaluateAccess(nsstaTrainer, "material:ingest", { divisionId: "div-sdrd" }).allowed).toBe(true);
    expect(evaluateAccess(nsstaTrainer, "analytics:trainer", { divisionId: "div-nad" }).allowed).toBe(true);
    expect(evaluateAccess(nsstaTrainer, "audit:read").allowed).toBe(false);
    expect(evaluateAccess(nsstaTrainer, "users:manage").allowed).toBe(false);
    expect(evaluateAccess(nsstaTrainer, "competency:manage").allowed).toBe(false);
    expect(evaluateAccess(nsstaTrainer, "catalog:manage").allowed).toBe(false);
    expect(evaluateAccess(nsstaTrainer, "analytics:admin").allowed).toBe(false);
  });

  it("keeps non-NSSTA divisional trainers strictly scoped to their own division", () => {
    expect(evaluateAccess(divisionalTrainer, "assessment:review", { divisionId: "div-nad" }).allowed).toBe(true);
    expect(evaluateAccess(divisionalTrainer, "material:ingest", { divisionId: "div-nad" }).allowed).toBe(true);
    expect(evaluateAccess(divisionalTrainer, "assessment:review", { divisionId: "div-sdrd" }).allowed).toBe(false);
    expect(evaluateAccess(divisionalTrainer, "competency:read", { divisionId: "div-sdrd" }).allowed).toBe(false);
    expect(evaluateAccess(divisionalTrainer, "audit:read").allowed).toBe(false);
  });

  it("allows ADMIN cross-division governance and audit read", () => {
    expect(evaluateAccess(admin, "audit:read").allowed).toBe(true);
    expect(evaluateAccess(admin, "users:manage", { divisionId: "div-nad" }).allowed).toBe(true);
    expect(evaluateAccess(admin, "analytics:admin", { divisionId: "div-sdrd" }).allowed).toBe(true);
  });
});
