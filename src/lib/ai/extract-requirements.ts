import { getPublicAppConfig } from "@/config/env";
import {
  buildExtractionUserPrompt,
  EXTRACTION_SYSTEM_INSTRUCTION,
  GEMINI_EXTRACTION_RESPONSE_SCHEMA,
} from "@/lib/ai/extraction-prompt";
import { GeminiProvider } from "@/lib/ai/gemini-provider";
import {
  AiProviderError,
  type StructuredLlmProvider,
} from "@/lib/ai/provider";
import { verifyCandidateQuotations } from "@/lib/evidence/source-checks";
import { RawAiExtractionPayloadSchema } from "@/schemas/extraction";
import type { OriginalProjectRequest } from "@/types/brief";
import type {
  AnalyzeSuccessResponse,
  RawAiExtractionPayload,
} from "@/types/extraction";

const MAX_OUTPUT_TOKENS = 4096;
const MAX_ATTEMPTS = 2; // 1 initial attempt + at most 1 controlled retry

export interface ExtractRequirementsOptions {
  requestId: string;
  originalRequest: OriginalProjectRequest;
  provider?: StructuredLlmProvider;
  timeoutMs?: number;
  signal?: AbortSignal;
}

function parseAndValidatePayload(rawText: string): RawAiExtractionPayload {
  let parsedJson: unknown;
  try {
    parsedJson = JSON.parse(rawText);
  } catch {
    throw new AiProviderError(
      "AI_INVALID_RESPONSE",
      "The AI provider returned malformed JSON.",
      true
    );
  }

  const validated = RawAiExtractionPayloadSchema.safeParse(parsedJson);
  if (!validated.success) {
    throw new AiProviderError(
      "AI_INVALID_RESPONSE",
      "The AI response did not conform to the required candidate extraction schema.",
      true
    );
  }

  return validated.data;
}

/**
 * Runs the Phase 1 structured requirement extraction pipeline with bounded retry
 * and preliminary deterministic source-quotation checks.
 */
export async function extractRequirementCandidates(
  options: ExtractRequirementsOptions
): Promise<AnalyzeSuccessResponse> {
  const { requestId, originalRequest, signal } = options;
  const timeoutMs =
    options.timeoutMs ?? getPublicAppConfig().aiRequestTimeoutMs;
  const provider = options.provider ?? new GeminiProvider();
  const userContent = buildExtractionUserPrompt(originalRequest.rawText);

  const startedAt = Date.now();
  const deadlineAt = startedAt + timeoutMs;
  let attempts = 0;
  let lastError: AiProviderError | null = null;
  let validatedPayload: RawAiExtractionPayload | null = null;
  let usedModel = provider.modelName;
  let usedProvider = provider.providerName;

  while (attempts < MAX_ATTEMPTS) {
    if (signal?.aborted) {
      throw new AiProviderError("AI_CANCELLED", "The AI extraction request was cancelled.", true);
    }
    const remainingMs = deadlineAt - Date.now();
    if (remainingMs <= 0 || (attempts > 0 && remainingMs < 50)) {
      throw new AiProviderError("AI_TIMEOUT", "Insufficient time remaining for AI extraction.", true);
    }

    attempts += 1;
    try {
      const result = await provider.generateStructuredJson({
        systemInstruction: EXTRACTION_SYSTEM_INSTRUCTION,
        userContent,
        responseSchema: GEMINI_EXTRACTION_RESPONSE_SCHEMA,
        maxOutputTokens: MAX_OUTPUT_TOKENS,
        timeoutMs: remainingMs,
        signal,
      });

      usedModel = result.model;
      usedProvider = result.provider;
      validatedPayload = parseAndValidatePayload(result.rawText);
      break;
    } catch (error) {
      const normalized =
        error instanceof AiProviderError
          ? error
          : new AiProviderError(
              "AI_PROVIDER_ERROR",
              "Unexpected AI extraction failure.",
              true
            );
      lastError = normalized;

      const remainingAfter = deadlineAt - Date.now();
      const canRetry =
        attempts < MAX_ATTEMPTS &&
        normalized.retryable &&
        normalized.code !== "AI_CANCELLED" &&
        normalized.code !== "AI_NOT_CONFIGURED" &&
        remainingAfter >= 50;

      if (!canRetry) {
        throw normalized;
      }

      if (
        (normalized.code === "AI_RATE_LIMITED" || normalized.code === "AI_PROVIDER_ERROR") &&
        remainingAfter > 500
      ) {
        await new Promise((r) => setTimeout(r, Math.min(350, remainingAfter - 400)));
      }
    }
  }

  if (!validatedPayload) {
    throw (
      lastError ??
      new AiProviderError(
        "AI_INVALID_RESPONSE",
        "AI extraction failed to produce valid structured output.",
        true
      )
    );
  }

  const normalizedCandidates = verifyCandidateQuotations(
    originalRequest,
    validatedPayload.candidates
  );

  const durationMs = Math.max(0, Date.now() - startedAt);

  return {
    ok: true,
    requestId,
    semanticVerificationPending: true,
    notice: "Extraction complete - evidence verification pending.",
    originalRequest,
    extraction: {
      projectObjective: validatedPayload.projectObjective,
      candidates: normalizedCandidates,
      missingDecisions: validatedPayload.missingDecisions,
      clarificationQuestions: validatedPayload.clarificationQuestions,
    },
    metadata: {
      requestId,
      provider: usedProvider,
      model: usedModel,
      durationMs,
      attempts,
      extractedAt: new Date().toISOString(),
      semanticVerificationPending: true,
    },
  };
}
