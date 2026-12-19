export const COPILOT_SCOPE_POLICY = "APPROVED_ONLY" as const;

export {
  copilotAskSchema,
  copilotStructuredAnswerSchema,
  rankApprovedChunks,
  type CopilotStructuredAnswer,
  type RankedChunk,
  type RetrievableChunk,
} from "./domain";

export { askStudyCopilot, type CopilotResponse, type RetrievalMode } from "./service";
