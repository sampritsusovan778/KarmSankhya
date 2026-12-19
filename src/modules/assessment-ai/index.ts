/**
 * Phase 5 module boundary: Document ingestion into pgvector, two-stage MCQ
 * generator + verifier, SME review workflow, exam runner, and item telemetry.
 */
export const QUESTION_LIFECYCLE = ["DRAFT", "APPROVED", "ACTIVE", "RETIRED"] as const;
export type QuestionLifecycleState = (typeof QUESTION_LIFECYCLE)[number];
