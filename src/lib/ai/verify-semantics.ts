import { getPublicAppConfig } from "@/config/env";
import { GeminiProvider } from "@/lib/ai/gemini-provider";
import {
  AiProviderError,
  type StructuredLlmProvider,
} from "@/lib/ai/provider";
import {
  buildVerificationUserPrompt,
  GEMINI_VERIFICATION_RESPONSE_SCHEMA,
  VERIFICATION_SYSTEM_INSTRUCTION,
} from "@/lib/ai/verification-prompt";
import { RawSemanticVerificationPayloadSchema } from "@/schemas/verification";
import type { OriginalProjectRequest } from "@/types/brief";
import type { NormalizedRequirementCandidate } from "@/types/extraction";
import type { SemanticVerificationDecision } from "@/types/verification";

const MAX_OUTPUT_TOKENS = 4096;
const MAX_ATTEMPTS = 2;

export interface VerifySemanticsOptions {
  originalRequest: OriginalProjectRequest;
  candidates: readonly NormalizedRequirementCandidate[];
  provider?: StructuredLlmProvider;
  timeoutMs?: number;
  signal?: AbortSignal;
}

export interface VerifySemanticsResult {
  decisionsByCandidateId: Map<string, SemanticVerificationDecision>;
  durationMs: number;
  attempts: number;
  model: string;
  provider: string;
}

export function validateVerificationDecisions(
  decisions: readonly SemanticVerificationDecision[],
  expectedCandidateIds: readonly string[]
): Map<string, SemanticVerificationDecision> {
  const expectedSet = new Set(expectedCandidateIds);
  const byId = new Map<string, SemanticVerificationDecision>();

  for (const decision of decisions) {
    if (!expectedSet.has(decision.candidateId)) {
      throw new AiProviderError(
        "AI_INVALID_RESPONSE",
        `Semantic verification returned unknown candidateId '${decision.candidateId}'.`,
        true
      );
    }
    if (byId.has(decision.candidateId)) {
      throw new AiProviderError(
        "AI_INVALID_RESPONSE",
        `Semantic verification returned duplicate decision for candidateId '${decision.candidateId}'.`,
        true
      );
    }
    byId.set(decision.candidateId, decision);
  }

  for (const expectedId of expectedCandidateIds) {
    if (!byId.has(expectedId)) {
      throw new AiProviderError(
        "AI_INVALID_RESPONSE",
        `Semantic verification omitted required decision for candidateId '${expectedId}'.`,
        true
      );
    }
  }

  return byId;
}

function parseAndValidateVerification(
  rawText: string,
  expectedCandidateIds: readonly string[]
): Map<string, SemanticVerificationDecision> {
  let parsedJson: unknown;
  try {
    parsedJson = JSON.parse(rawText);
  } catch {
    throw new AiProviderError(
      "AI_INVALID_RESPONSE",
      "Semantic verification returned malformed JSON.",
      true
    );
  }

  const validated = RawSemanticVerificationPayloadSchema.safeParse(parsedJson);
  if (!validated.success) {
    throw new AiProviderError(
      "AI_INVALID_RESPONSE",
      "Semantic verification response failed schema validation.",
      true
    );
  }

  return validateVerificationDecisions(
    validated.data.decisions,
    expectedCandidateIds
  );
}

/**
 * Runs a single bounded semantic verification pass over the extracted candidate batch.
 */
export async function verifyCandidatesSemantically(
  options: VerifySemanticsOptions
): Promise<VerifySemanticsResult> {
  const { originalRequest, candidates, signal } = options;
  const timeoutMs =
    options.timeoutMs ?? getPublicAppConfig().aiRequestTimeoutMs;
  const provider = options.provider ?? new GeminiProvider();

  if (candidates.length === 0) {
    return {
      decisionsByCandidateId: new Map(),
      durationMs: 0,
      attempts: 0,
      model: provider.modelName,
      provider: provider.providerName,
    };
  }

  const expectedIds = candidates.map((c) => c.id);
  const userContent = buildVerificationUserPrompt(
    originalRequest.rawText,
    candidates
  );
  const startedAt = Date.now();
  const deadlineAt = startedAt + timeoutMs;
  let attempts = 0;
  let lastError: AiProviderError | null = null;

  while (attempts < MAX_ATTEMPTS) {
    if (signal?.aborted) {
      throw new AiProviderError("AI_CANCELLED", "Semantic verification was cancelled.", true);
    }
    const remainingMs = deadlineAt - Date.now();
    if (remainingMs <= 0 || (attempts > 0 && remainingMs < 500)) {
      throw new AiProviderError("AI_TIMEOUT", "Insufficient time remaining for semantic verification.", true);
    }

    attempts += 1;
    try {
      const result = await provider.generateStructuredJson({
        systemInstruction: VERIFICATION_SYSTEM_INSTRUCTION,
        userContent,
        responseSchema: GEMINI_VERIFICATION_RESPONSE_SCHEMA,
        maxOutputTokens: MAX_OUTPUT_TOKENS,
        timeoutMs: remainingMs,
        signal,
      });

      const decisionsByCandidateId = parseAndValidateVerification(
        result.rawText,
        expectedIds
      );

      return {
        decisionsByCandidateId,
        durationMs: Math.max(0, Date.now() - startedAt),
        attempts,
        model: result.model,
        provider: result.provider,
      };
    } catch (error) {
      const normalized =
        error instanceof AiProviderError
          ? error
          : new AiProviderError(
              "AI_PROVIDER_ERROR",
              "Unexpected semantic verification failure.",
              true
            );
      lastError = normalized;

      const remainingAfter = deadlineAt - Date.now();
      const canRetry =
        attempts < MAX_ATTEMPTS &&
        normalized.retryable &&
        normalized.code !== "AI_CANCELLED" &&
        normalized.code !== "AI_NOT_CONFIGURED" &&
        normalized.code !== "AI_TIMEOUT" &&
        remainingAfter >= 1000;

      if (!canRetry) {
        throw normalized;
      }

      if (normalized.code === "AI_RATE_LIMITED" || normalized.code === "AI_PROVIDER_ERROR") {
        await new Promise((r) => setTimeout(r, Math.min(350, remainingAfter - 500)));
      }
    }
  }

  throw (
    lastError ??
    new AiProviderError(
      "AI_INVALID_RESPONSE",
      "Semantic verification failed to produce valid decisions.",
      true
    )
  );
}
