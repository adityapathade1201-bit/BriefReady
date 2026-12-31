import type { z } from "zod";
import type {
  AnalysisErrorResponseSchema,
  AnalysisResponseSchema,
  AnalysisSuccessResponseSchema,
  ApiErrorCodeSchema,
  ClarificationQuestionSchema,
  ClarificationSourceDocumentSchema,
  ConfirmedDeliverableItemSchema,
  EvidenceSourceTypeSchema,
  EvidenceVerificationResultSchema,
  ExtractedRequirementSchema,
  OriginalProjectRequestSchema,
  QuestionPrioritySchema,
  RequirementCategorySchema,
  RequirementOriginSchema,
  RequirementStatusSchema,
  SourceEvidenceSchema,
  StructuredProjectBriefSchema,
} from "@/schemas/brief";

export type EvidenceSourceType = z.infer<typeof EvidenceSourceTypeSchema>;
export type ClarificationSourceDocument = z.infer<
  typeof ClarificationSourceDocumentSchema
>;

export type RequirementStatus = z.infer<typeof RequirementStatusSchema>;
export type RequirementCategory = z.infer<typeof RequirementCategorySchema>;
export type EvidenceVerificationResult = z.infer<
  typeof EvidenceVerificationResultSchema
>;
export type QuestionPriority = z.infer<typeof QuestionPrioritySchema>;
export type RequirementOrigin = z.infer<typeof RequirementOriginSchema>;
export type OriginalProjectRequest = z.infer<
  typeof OriginalProjectRequestSchema
>;
export type SourceEvidence = z.infer<typeof SourceEvidenceSchema>;
export type ExtractedRequirement = z.infer<typeof ExtractedRequirementSchema>;
export type ClarificationQuestion = z.infer<
  typeof ClarificationQuestionSchema
>;
export type ConfirmedDeliverableItem = z.infer<
  typeof ConfirmedDeliverableItemSchema
>;
export type StructuredProjectBrief = z.infer<
  typeof StructuredProjectBriefSchema
>;
export type ApiErrorCode = z.infer<typeof ApiErrorCodeSchema>;
export type AnalysisSuccessResponse = z.infer<
  typeof AnalysisSuccessResponseSchema
>;
export type AnalysisErrorResponse = z.infer<typeof AnalysisErrorResponseSchema>;
export type AnalysisResponse = z.infer<typeof AnalysisResponseSchema>;
