import { z } from "zod";
import {
  ClarificationSourceDocumentSchema,
  EvidenceVerificationResultSchema,
  RequirementCategorySchema,
  RequirementStatusSchema,
  SourceEvidenceSchema,
} from "@/schemas/brief";
import { AnalyzeErrorResponseSchema, CandidateModalitySchema } from "@/schemas/extraction";

export const ClarificationVerifyRequestSchema = z.object({
  questionId: z.string().trim().min(1),
  requirementId: z.string().trim().min(1),
  questionText: z.string().trim().min(1),
  unresolvedTitle: z.string().trim().min(1),
  unresolvedCategory: RequirementCategorySchema,
  answerText: z.string(),
  originalRequestText: z.string().min(1),
  existingConfirmedContext: z
    .array(
      z.object({
        id: z.string().trim().min(1),
        title: z.string().trim().min(1),
        category: RequirementCategorySchema,
        description: z.string().trim().min(1),
      })
    )
    .max(100),
});

export const RawClarificationVerificationSchema = z
  .object({
    quotation: z.string(),
    verificationResult: EvidenceVerificationResultSchema,
    modality: CandidateModalitySchema,
    resolvesDecision: z.boolean(),
    hasConflict: z.boolean(),
    conflictDescription: z.string().trim().nullish(),
    proposedTitle: z.string().trim().min(1),
    proposedDescription: z.string().trim().min(1),
    justification: z.string().trim().min(1),
  })
  .strict();

export const ClarificationVerifySuccessResponseSchema = z.object({
  ok: z.literal(true),
  requestId: z.string().trim().min(1),
  questionId: z.string().trim().min(1),
  requirementId: z.string().trim().min(1),
  sourceDocument: ClarificationSourceDocumentSchema,
  evidence: z.array(SourceEvidenceSchema),
  verificationResult: EvidenceVerificationResultSchema,
  modality: CandidateModalitySchema,
  resolvesDecision: z.boolean(),
  hasConflict: z.boolean(),
  conflictDescription: z.string().optional(),
  proposedRequirement: z.object({
    title: z.string().trim().min(1),
    description: z.string().trim().min(1),
    category: RequirementCategorySchema,
    status: RequirementStatusSchema,
  }),
  justification: z.string().trim().min(1),
  metadata: z.object({
    model: z.string().trim().min(1),
    durationMs: z.number().nonnegative(),
  }),
});

export const ClarificationVerifyResponseSchema = z.discriminatedUnion("ok", [
  ClarificationVerifySuccessResponseSchema,
  AnalyzeErrorResponseSchema,
]);
