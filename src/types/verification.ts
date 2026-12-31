import type { z } from "zod";
import type {
  BriefReadinessSummarySchema,
  DetectedConflictSchema,
  RawSemanticVerificationPayloadSchema,
  ReadinessStateSchema,
  SemanticVerificationDecisionSchema,
  UnsupportedCandidateDiagnosticSchema,
  VerifiedAnalyzeMetadataSchema,
  VerifiedAnalyzeResponseSchema,
  VerifiedAnalyzeSuccessResponseSchema,
} from "@/schemas/verification";

export type SemanticVerificationDecision = z.infer<
  typeof SemanticVerificationDecisionSchema
>;
export type RawSemanticVerificationPayload = z.infer<
  typeof RawSemanticVerificationPayloadSchema
>;
export type DetectedConflict = z.infer<typeof DetectedConflictSchema>;
export type ReadinessState = z.infer<typeof ReadinessStateSchema>;
export type BriefReadinessSummary = z.infer<typeof BriefReadinessSummarySchema>;
export type UnsupportedCandidateDiagnostic = z.infer<
  typeof UnsupportedCandidateDiagnosticSchema
>;
export type VerifiedAnalyzeMetadata = z.infer<
  typeof VerifiedAnalyzeMetadataSchema
>;
export type VerifiedAnalyzeSuccessResponse = z.infer<
  typeof VerifiedAnalyzeSuccessResponseSchema
>;
export type VerifiedAnalyzeResponse = z.infer<
  typeof VerifiedAnalyzeResponseSchema
>;
