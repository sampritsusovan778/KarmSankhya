import { describe, expect, it } from "vitest";
import {
  buildCompetencyHeatmap,
  computeTrainingLift,
  forecastTpacSeatDemand,
} from "./domain";

describe("analytics domain: heatmap, lift, and TPAC forecast", () => {
  it("aggregates division × domain averages ignoring null levels", () => {
    const cells = buildCompetencyHeatmap([
      { divisionCode: "NAD", domain: "STATISTICAL", effectiveLevel: 4 },
      { divisionCode: "NAD", domain: "STATISTICAL", effectiveLevel: 2 },
      { divisionCode: "NAD", domain: "STATISTICAL", effectiveLevel: null },
    ]);
    expect(cells).toEqual([
      { divisionCode: "NAD", domain: "STATISTICAL", sampleCount: 2, avgLevel: 3 },
    ]);
  });

  it("computes pre/post training lift accurately", () => {
    const lift = computeTrainingLift([
      { baselineLevel: 2, postCourseLevel: 4 },
      { baselineLevel: 3, postCourseLevel: 4 },
    ]);
    expect(lift.avgBaselineLevel).toBe(2.5);
    expect(lift.avgPostLevel).toBe(4);
    expect(lift.avgLiftLevels).toBe(1.5);
  });

  it("forecasts TPAC seat shortfalls against open seats", () => {
    const rows = forecastTpacSeatDemand(
      [
        {
          batchCode: "B1",
          courseTitle: "Sampling",
          competencyCode: "STAT-101",
          seatCapacity: 30,
          seatsBooked: 28,
        },
      ],
      new Map([["STAT-101", 5]])
    );
    expect(rows[0]?.openSeats).toBe(2);
    expect(rows[0]?.shortfall).toBe(3);
  });
});
