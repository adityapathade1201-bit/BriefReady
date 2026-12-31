import { z } from "zod";
import {
  EvidenceVerificationResultSchema,
  ExtractedRequirementSchema,
  OriginalProjectRequestSchema,
  StructuredProjectBriefSchema,
} from "@/schemas/brief";
import {
  AnalyzeErrorResponseSchema,
  CandidateModalitySchema,
  NormalizedRequirementCandidateSchema,
} from "@/schemas/extraction";

export const SemanticVerificationDecisionSchema = z
  .object({
    candidateId: z.string().trim().min(1),
    evidenceQuotation: z.string(),
    verificationResult: EvidenceVerificationResultSchema,
    modality: CandidateModalitySchema,
    hasContradiction: z.boolean(),
    contradictionNote: z.string().trim().nullish(),
    justification: z.string().trim().min(1),
    suggestedClarification: z.string().trim().nullish(),
  })
  .strict();

export const RawSemanticVerificationPayloadSchema = z
  .object({
    decisions: z.array(SemanticVerificationDecisionSchema),
  })
  .strict();

export const DetectedConflictSchema = z.object({
  id: z.string().trim().min(1),
  category: z.string().trim().min(1),
  description: z.string().trim().min(1),
  quotations: z.array(z.string().min(1)),
  requirementIds: z.array(z.string().trim().min(1)),
});

export const ReadinessStateSchema = z.enum([
  "Ready for human review",
  "Needs clarification",
  "Verification incomplete",
]);

export const BriefReadinessSummarySchema = z.object({
  readinessState: ReadinessStateSchema,
  confirmedCount: z.number().int().nonnegative(),
  unclearCount: z.number().int().nonnegative(),
  missingCount: z.number().int().nonnegative(),
  unsupportedCount: z.number().int().nonnegative(),
  unresolvedBlockersCount: z.number().int().nonnegative(),
  detectedConflictsCount: z.number().int().nonnegative(),
  exclusionsCount: z.number().int().nonnegative(),
});

export const UnsupportedCandidateDiagnosticSchema = z.object({
  candidateId: z.string().trim().min(1),
  title: z.string().trim().min(1),
  reason: z.string().trim().min(1),
  rejectedQuotations: z.array(z.string()),
});

export const VerifiedAnalyzeMetadataSchema = z.object({
  requestId: z.string().trim().min(1),
  provider: z.string().trim().min(1),
  model: z.string().trim().min(1),
  extractionDurationMs: z.number().nonnegative(),
  verificationDurationMs: z.number().nonnegative(),
  totalDurationMs: z.number().nonnegative(),
  extractionAttempts: z.number().int().positive(),
  verificationAttempts: z.number().int().nonnegative(),
  verifiedAt: z.string().datetime(),
});

export const VerifiedAnalyzeSuccessResponseSchema = z.object({
  ok: z.literal(true),
  requestId: z.string().trim().min(1),
  verificationStatus: z.enum(["Verified", "VerificationIncomplete"]),
  originalRequest: OriginalProjectRequestSchema,
  brief: StructuredProjectBriefSchema,
  classifications: z.object({
    confirmed: z.array(ExtractedRequirementSchema),
    unclear: z.array(ExtractedRequirementSchema),
    missing: z.array(ExtractedRequirementSchema),
    exclusions: z.array(ExtractedRequirementSchema),
    unsupported: z.array(UnsupportedCandidateDiagnosticSchema),
  }),
  conflicts: z.array(DetectedConflictSchema),
  readiness: BriefReadinessSummarySchema,
  preliminaryCandidates: z.array(NormalizedRequirementCandidateSchema).optional(),
  metadata: VerifiedAnalyzeMetadataSchema,
});

export const VerifiedAnalyzeResponseSchema = z.discriminatedUnion("ok", [
  VerifiedAnalyzeSuccessResponseSchema,
  AnalyzeErrorResponseSchema,
]);
