export const ANALYTICS_SCOPES = ["LEARNER", "TRAINER", "ADMIN"] as const;

export {
  buildCompetencyHeatmap,
  computeTrainingLift,
  forecastTpacSeatDemand,
  type HeatmapCell,
  type HeatmapCellInput,
  type PrePostPair,
  type TpacDemandRow,
  type TrainingLiftSummary,
} from "./domain";

export {
  getAdminDashboardData,
  getLearnerDashboardData,
  getTrainerDashboardData,
} from "./service";
