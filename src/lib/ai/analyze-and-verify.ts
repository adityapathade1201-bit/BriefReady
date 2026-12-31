import { getPublicAppConfig } from "@/config/env";
import { extractRequirementCandidates } from "@/lib/ai/extract-requirements";
import type { StructuredLlmProvider } from "@/lib/ai/provider";
import { verifyCandidatesSemantically } from "@/lib/ai/verify-semantics";
import {
  assembleVerifiedBrief,
  buildReadinessSummary,
} from "@/lib/brief/assemble-brief";
import { classifyRequirements } from "@/lib/brief/classify-requirements";
import type { OriginalProjectRequest } from "@/types/brief";
import type { VerifiedAnalyzeSuccessResponse } from "@/types/verification";

export interface AnalyzeAndVerifyOptions {
  requestId: string;
  originalRequest: OriginalProjectRequest;
  extractionProvider?: StructuredLlmProvider;
  verificationProvider?: StructuredLlmProvider;
  timeoutMs?: number;
  signal?: AbortSignal;
}

/**
 * Runs Phase 1 extraction followed by Phase 2 semantic verification,
 * deterministic classification, deduplication, and VerifiedBrief assembly.
 */
export async function analyzeAndVerifyRequest(
  options: AnalyzeAndVerifyOptions
): Promise<VerifiedAnalyzeSuccessResponse> {
  const { requestId, originalRequest, signal } = options;
  const totalBudgetMs =
    options.timeoutMs ?? getPublicAppConfig().aiRequestTimeoutMs;
  const totalStart = Date.now();

  const extractionResult = await extractRequirementCandidates({
    requestId,
    originalRequest,
    provider: options.extractionProvider,
    timeoutMs: totalBudgetMs,
    signal,
  });

  const extractionDurationMs = extractionResult.metadata.durationMs;
  const remainingMs = Math.max(2000, totalBudgetMs - extractionDurationMs);

  try {
    const verificationResult = await verifyCandidatesSemantically({
      originalRequest,
      candidates: extractionResult.extraction.candidates,
      provider: options.verificationProvider,
      timeoutMs: remainingMs,
      signal,
    });

    const classification = classifyRequirements(
      originalRequest,
      extractionResult.extraction.candidates,
      extractionResult.extraction.missingDecisions,
      verificationResult.decisionsByCandidateId
    );

    const assembled = assembleVerifiedBrief({
      projectObjective: extractionResult.extraction.projectObjective,
      originalRequest,
      classification,
      rawQuestions: extractionResult.extraction.clarificationQuestions,
      model: verificationResult.model,
      verificationComplete: true,
    });

    const totalDurationMs = Math.max(0, Date.now() - totalStart);

    return {
      ok: true,
      requestId,
      verificationStatus: "Verified",
      originalRequest,
      brief: assembled.brief,
      classifications: {
        confirmed: classification.confirmed,
        unclear: classification.unclear,
        missing: classification.missing,
        exclusions: classification.exclusions,
        unsupported: classification.unsupported,
      },
      conflicts: assembled.conflicts,
      readiness: assembled.readiness,
      metadata: {
        requestId,
        provider: verificationResult.provider,
        model: verificationResult.model,
        extractionDurationMs,
        verificationDurationMs: verificationResult.durationMs,
        totalDurationMs,
        extractionAttempts: extractionResult.metadata.attempts,
        verificationAttempts: verificationResult.attempts,
        verifiedAt: new Date().toISOString(),
      },
    };
  } catch {
    // Fail safely on semantic verification error: never promote unverified candidates to Confirmed
    const emptyClassification = classifyRequirements(
      originalRequest,
      [],
      extractionResult.extraction.missingDecisions,
      new Map()
    );

    const readiness = buildReadinessSummary(emptyClassification, [], false);
    const totalDurationMs = Math.max(0, Date.now() - totalStart);

    return {
      ok: true,
      requestId,
      verificationStatus: "VerificationIncomplete",
      originalRequest,
      brief: {
        title: "Verification Incomplete — Retry Required",
        summary:
          "Preliminary extraction completed, but semantic evidence verification could not finish. No requirements have been promoted to Confirmed.",
        originalRequest,
        requirements: emptyClassification.missing,
        confirmedDeliverables: [],
        exclusions: [],
        clarificationQuestions: [],
        metadata: {
          generatedAt: new Date().toISOString(),
          model: extractionResult.metadata.model,
          hasHumanEdits: false,
        },
      },
      classifications: {
        confirmed: [],
        unclear: [],
        missing: emptyClassification.missing,
        exclusions: [],
        unsupported: [],
      },
      conflicts: [],
      readiness,
      preliminaryCandidates: extractionResult.extraction.candidates,
      metadata: {
        requestId,
        provider: extractionResult.metadata.provider,
        model: extractionResult.metadata.model,
        extractionDurationMs,
        verificationDurationMs: Math.max(
          0,
          totalDurationMs - extractionDurationMs
        ),
        totalDurationMs,
        extractionAttempts: extractionResult.metadata.attempts,
        verificationAttempts: 1,
        verifiedAt: new Date().toISOString(),
      },
    };
  }
}
