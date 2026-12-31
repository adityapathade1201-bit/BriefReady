import { z } from "zod";
import {
  OriginalProjectRequestSchema,
  QuestionPrioritySchema,
} from "@/schemas/brief";

export const CANDIDATE_CATEGORIES = [
  "Deliverable",
  "Feature",
  "NonFunctional",
  "Constraint",
  "Exclusion",
  "Budget",
  "Deadline",
  "Responsibility",
  "Design",
  "AcceptanceCriteria",
  "Other",
] as const;
export const CandidateCategorySchema = z.enum(CANDIDATE_CATEGORIES);

export const CANDIDATE_MODALITIES = [
  "Explicit",
  "Ambiguous",
  "Optional",
  "Conditional",
  "Excluded",
] as const;
export const CandidateModalitySchema = z.enum(CANDIDATE_MODALITIES);

export const RawRequirementCandidateSchema = z
  .object({
    tempId: z.string().trim().min(1),
    title: z.string().trim().min(1),
    summary: z.string().trim().min(1),
    category: CandidateCategorySchema,
    modality: CandidateModalitySchema,
    sourceQuotations: z.array(z.string()),
    rationale: z.string().trim().min(1),
  })
  .strict();

export const RawMissingDecisionSchema = z
  .object({
    tempId: z.string().trim().min(1),
    topic: z.string().trim().min(1),
    category: CandidateCategorySchema,
    reason: z.string().trim().min(1),
    suggestedQuestion: z.string().trim().min(1),
  })
  .strict();

export const RawClarificationQuestionSchema = z
  .object({
    priority: QuestionPrioritySchema,
    question: z.string().trim().min(1),
    rationale: z.string().trim().min(1),
  })
  .strict();

export const RawAiExtractionPayloadSchema = z
  .object({
    projectObjective: z.string().trim().min(1),
    candidates: z.array(RawRequirementCandidateSchema),
    missingDecisions: z.array(RawMissingDecisionSchema),
    clarificationQuestions: z.array(RawClarificationQuestionSchema),
  })
  .strict();

export const SourceMatchStatusSchema = z.enum([
  "Matched",
  "RepeatedMatch",
  "Unmatched",
  "None",
]);

export const VerifiedSourceMatchSchema = z.object({
  quotation: z.string().min(1),
  sourceId: z.string().trim().min(1),
  startOffset: z.number().int().nonnegative(),
  endOffset: z.number().int().positive(),
  matchCount: z.number().int().positive(),
  matchStatus: z.enum(["Matched", "RepeatedMatch"]),
});

export const RejectedQuotationSchema = z.object({
  quotation: z.string(),
  reason: z.string().min(1),
});

export const NormalizedRequirementCandidateSchema = z.object({
  id: z.string().trim().min(1),
  title: z.string().trim().min(1),
  summary: z.string().trim().min(1),
  category: CandidateCategorySchema,
  modality: CandidateModalitySchema,
  rationale: z.string().trim().min(1),
  semanticVerificationStatus: z.literal("PendingPhase2"),
  quotationCheckStatus: SourceMatchStatusSchema,
  evidenceMatches: z.array(VerifiedSourceMatchSchema),
  rejectedQuotations: z.array(RejectedQuotationSchema),
});

export const ExtractionMetadataSchema = z.object({
  requestId: z.string().trim().min(1),
  provider: z.string().trim().min(1),
  model: z.string().trim().min(1),
  durationMs: z.number().nonnegative(),
  attempts: z.number().int().positive(),
  extractedAt: z.string().datetime(),
  semanticVerificationPending: z.literal(true),
});

export const AnalyzeInputSchema = z.object({
  requestText: z.string({
    error: "requestText must be a string.",
  }),
});

export const AnalyzeErrorCodeSchema = z.enum([
  "INVALID_JSON",
  "EMPTY_INPUT",
  "INPUT_TOO_LONG",
  "RATE_LIMITED",
  "DISTRIBUTED_STORE_UNAVAILABLE",
  "AI_NOT_CONFIGURED",
  "AI_TIMEOUT",
  "AI_RATE_LIMITED",
  "AI_INVALID_RESPONSE",
  "AI_PROVIDER_ERROR",
  "INTERNAL_ERROR",
]);

export const AnalyzeSuccessResponseSchema = z.object({
  ok: z.literal(true),
  requestId: z.string().trim().min(1),
  semanticVerificationPending: z.literal(true),
  notice: z.literal("Extraction complete - evidence verification pending."),
  originalRequest: OriginalProjectRequestSchema,
  extraction: z.object({
    projectObjective: z.string().trim().min(1),
    candidates: z.array(NormalizedRequirementCandidateSchema),
    missingDecisions: z.array(RawMissingDecisionSchema),
    clarificationQuestions: z.array(RawClarificationQuestionSchema),
  }),
  metadata: ExtractionMetadataSchema,
});

export const AnalyzeErrorResponseSchema = z.object({
  ok: z.literal(false),
  requestId: z.string().trim().min(1),
  error: z.object({
    code: AnalyzeErrorCodeSchema,
    message: z.string().trim().min(1),
    retryable: z.boolean(),
  }),
});

export const AnalyzeResponseSchema = z.discriminatedUnion("ok", [
  AnalyzeSuccessResponseSchema,
  AnalyzeErrorResponseSchema,
]);
