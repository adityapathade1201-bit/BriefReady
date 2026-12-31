import type { z } from "zod";
import type {
  AnalyzeErrorCodeSchema,
  AnalyzeErrorResponseSchema,
  AnalyzeInputSchema,
  AnalyzeResponseSchema,
  AnalyzeSuccessResponseSchema,
  CandidateCategorySchema,
  CandidateModalitySchema,
  ExtractionMetadataSchema,
  NormalizedRequirementCandidateSchema,
  RawAiExtractionPayloadSchema,
  RawClarificationQuestionSchema,
  RawMissingDecisionSchema,
  RawRequirementCandidateSchema,
  RejectedQuotationSchema,
  SourceMatchStatusSchema,
  VerifiedSourceMatchSchema,
} from "@/schemas/extraction";

export type CandidateCategory = z.infer<typeof CandidateCategorySchema>;
export type CandidateModality = z.infer<typeof CandidateModalitySchema>;
export type RawRequirementCandidate = z.infer<
  typeof RawRequirementCandidateSchema
>;
export type RawMissingDecision = z.infer<typeof RawMissingDecisionSchema>;
export type RawClarificationQuestion = z.infer<
  typeof RawClarificationQuestionSchema
>;
export type RawAiExtractionPayload = z.infer<
  typeof RawAiExtractionPayloadSchema
>;
export type SourceMatchStatus = z.infer<typeof SourceMatchStatusSchema>;
export type VerifiedSourceMatch = z.infer<typeof VerifiedSourceMatchSchema>;
export type RejectedQuotation = z.infer<typeof RejectedQuotationSchema>;
export type NormalizedRequirementCandidate = z.infer<
  typeof NormalizedRequirementCandidateSchema
>;
export type ExtractionMetadata = z.infer<typeof ExtractionMetadataSchema>;
export type AnalyzeInput = z.infer<typeof AnalyzeInputSchema>;
export type AnalyzeErrorCode = z.infer<typeof AnalyzeErrorCodeSchema>;
export type AnalyzeSuccessResponse = z.infer<
  typeof AnalyzeSuccessResponseSchema
>;
export type AnalyzeErrorResponse = z.infer<typeof AnalyzeErrorResponseSchema>;
export type AnalyzeResponse = z.infer<typeof AnalyzeResponseSchema>;
