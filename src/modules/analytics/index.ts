export const ANALYTICS_SCOPES = ["LEARNER", "TRAINER", "ADMIN"] as const;

export {
  PRIORITY_ORDER,
  buildCompetencyHeatmap,
  buildDomainGapProfile,
  buildHeatmapMatrix,
  buildPriorityDistribution,
  computeTrainingLift,
  forecastTpacSeatDemand,
  type DomainGapProfileRow,
  type HeatmapCell,
  type HeatmapCellInput,
  type HeatmapMatrix,
  type HeatmapMatrixCell,
  type HeatmapMatrixRow,
  type PrePostPair,
  type PriorityDistributionRow,
  type TpacDemandRow,
  type TrainingLiftSummary,
} from "./domain";

export {
  getAdminDashboardData,
  getLearnerDashboardData,
  getTrainerDashboardData,
} from "./service";
