import { describe, expect, it } from "vitest";
import { evaluateAccess } from "./rbac";

const official = {
  id: "u-off-1",
  email: "ananya.rao@mospi.gov.in",
  role: "OFFICIAL" as const,
  divisionId: "div-nad",
  cadre: "ISS",
};
const trainer = {
  id: "u-trn-1",
  email: "meera.iyer@nssta.gov.in",
  role: "TRAINER" as const,
  divisionId: "div-nssta",
  cadre: "ISS",
};
const admin = {
  id: "u-adm-1",
  email: "vikram.sharma@diid.gov.in",
  role: "ADMIN" as const,
  divisionId: "div-diid",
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

  it("allows TRAINER to review assessments and ingest materials in scope", () => {
    expect(evaluateAccess(trainer, "assessment:review", { divisionId: "div-nssta" }).allowed).toBe(true);
    expect(evaluateAccess(trainer, "material:ingest", { divisionId: "div-nssta" }).allowed).toBe(true);
    expect(evaluateAccess(trainer, "assessment:review", { divisionId: "div-nad" }).allowed).toBe(false);
    expect(evaluateAccess(trainer, "audit:read").allowed).toBe(false);
  });

  it("allows ADMIN cross-division governance and audit read", () => {
    expect(evaluateAccess(admin, "audit:read").allowed).toBe(true);
    expect(evaluateAccess(admin, "users:manage", { divisionId: "div-nad" }).allowed).toBe(true);
    expect(evaluateAccess(admin, "analytics:admin", { divisionId: "div-sdrd" }).allowed).toBe(true);
  });
});
