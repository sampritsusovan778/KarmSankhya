export const ANALYTICS_SCOPES = ["LEARNER", "TRAINER", "ADMIN"] as const;

export {
  PRIORITY_ORDER,
  buildCompetencyHeatmap,
  buildDomainGapProfile,
  buildHeatmapMatrix,
  buildPriorityDistribution,
  computeTrainingLift,
  detectLowMasteryCourses,
  forecastTpacSeatDemand,
  rankTpacNominationCandidates,
  type CourseEffectivenessFlag,
  type CourseEffectivenessInput,
  type CourseEffectivenessRow,
  type DomainGapProfileRow,
  type HeatmapCell,
  type HeatmapCellInput,
  type HeatmapMatrix,
  type HeatmapMatrixCell,
  type HeatmapMatrixRow,
  type NominationPriority,
  type PrePostPair,
  type PriorityDistributionRow,
  type RankedTpacNominee,
  type TpacDemandRow,
  type TpacNominationCandidateInput,
  type TrainingLiftSummary,
} from "./domain";

export {
  getAdminDashboardData,
  getLearnerDashboardData,
  getTpacNominationRanking,
  getTrainerDashboardData,
} from "./service";
