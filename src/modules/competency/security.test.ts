import { describe, expect, it } from "vitest";
import { AuthError } from "@/modules/identity";
import { appendCompetencyEvidence } from "./service";

const officialActor = {
  id: "u-official-test",
  email: "ananya.rao@mospi.gov.in",
  role: "OFFICIAL" as const,
  divisionId: "div-nad",
  cadre: "ISS",
};

describe("competency security: appendCompetencyEvidence lockdown", () => {
  it("blocks OFFICIAL from appending COURSE_COMPLETION directly with 403", async () => {
    await expect(
      appendCompetencyEvidence(officialActor, {
        userId: officialActor.id,
        competencyId: "comp-1",
        source: "COURSE_COMPLETION",
        level: 5,
      })
    ).rejects.toSatisfy((err: unknown) => err instanceof AuthError && err.status === 403);
  });

  it("blocks OFFICIAL from appending DIAGNOSTIC directly with 403", async () => {
    await expect(
      appendCompetencyEvidence(officialActor, {
        userId: officialActor.id,
        competencyId: "comp-1",
        source: "DIAGNOSTIC",
        level: 4,
      })
    ).rejects.toSatisfy((err: unknown) => err instanceof AuthError && err.status === 403);
  });

  it("blocks OFFICIAL from appending HRMS_BASELINE directly with 403", async () => {
    await expect(
      appendCompetencyEvidence(officialActor, {
        userId: officialActor.id,
        competencyId: "comp-1",
        source: "HRMS_BASELINE",
        level: 4,
      })
    ).rejects.toSatisfy((err: unknown) => err instanceof AuthError && err.status === 403);
  });
});
