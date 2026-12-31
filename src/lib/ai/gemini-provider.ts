import { GoogleGenAI } from "@google/genai";
import { getAiServerConfig, type AiServerConfig } from "@/config/env";
import {
  AiProviderError,
  type StructuredExtractionRequest,
  type StructuredExtractionResult,
  type StructuredLlmProvider,
} from "@/lib/ai/provider";

function assertServerOnly(): void {
  if (typeof window !== "undefined") {
    throw new Error("GeminiProvider can only be instantiated on the server.");
  }
}

function normalizeProviderError(
  error: unknown,
  didTimeout: boolean,
  callerAborted: boolean
): AiProviderError {
  if (error instanceof AiProviderError) {
    return error;
  }

  if (didTimeout) {
    return new AiProviderError(
      "AI_TIMEOUT",
      "The AI extraction request timed out. Please try again.",
      true
    );
  }

  if (callerAborted) {
    return new AiProviderError(
      "AI_CANCELLED",
      "The AI extraction request was cancelled.",
      true
    );
  }

  const rawMessage = error instanceof Error ? error.message : String(error);
  const status =
    typeof error === "object" && error !== null && "status" in error
      ? Number((error as { status?: unknown }).status)
      : undefined;

  if (
    status === 429 ||
    /rate limit|quota|resource_exhausted|429/i.test(rawMessage)
  ) {
    return new AiProviderError(
      "AI_RATE_LIMITED",
      "The AI provider rate limit or quota was reached. Please wait a moment and retry.",
      true
    );
  }

  if (status === 401 || status === 403 || /api key|unauthorized|permission/i.test(rawMessage)) {
    return new AiProviderError(
      "AI_NOT_CONFIGURED",
      "The AI provider credentials are missing or invalid on the server.",
      false
    );
  }

  if (/timeout|timed out|abort/i.test(rawMessage)) {
    return new AiProviderError(
      "AI_TIMEOUT",
      "The AI extraction request timed out. Please try again.",
      true
    );
  }

  return new AiProviderError(
    "AI_PROVIDER_ERROR",
    "The AI provider failed to complete the extraction request.",
    true
  );
}

export class GeminiProvider implements StructuredLlmProvider {
  readonly providerName = "gemini";
  readonly modelName: string;
  private readonly client: GoogleGenAI;

  constructor(config?: AiServerConfig) {
    assertServerOnly();
    let resolved: AiServerConfig;
    try {
      resolved = config ?? getAiServerConfig();
    } catch {
      throw new AiProviderError(
        "AI_NOT_CONFIGURED",
        "AI analysis is not configured on the server.",
        false
      );
    }

    this.modelName = resolved.geminiModel;
    this.client = new GoogleGenAI({
      vertexai: false,
      apiKey: resolved.geminiApiKey,
    });
  }

  async generateStructuredJson(
    request: StructuredExtractionRequest
  ): Promise<StructuredExtractionResult> {
    const controller = new AbortController();
    let didTimeout = false;
    let callerAborted = false;

    const onCallerAbort = () => {
      callerAborted = true;
      controller.abort();
    };

    if (request.signal) {
      if (request.signal.aborted) {
        callerAborted = true;
        controller.abort();
      } else {
        request.signal.addEventListener("abort", onCallerAbort, { once: true });
      }
    }

    const timer = setTimeout(() => {
      didTimeout = true;
      controller.abort();
    }, request.timeoutMs);

    try {
      const response = await this.client.models.generateContent({
        model: this.modelName,
        contents: request.userContent,
        config: {
          systemInstruction: request.systemInstruction,
          responseMimeType: "application/json",
          responseSchema: request.responseSchema,
          maxOutputTokens: request.maxOutputTokens,
          temperature: 0.1,
          abortSignal: controller.signal,
        },
      });

      const rawText = response.text?.trim() ?? "";
      if (!rawText) {
        throw new AiProviderError(
          "AI_INVALID_RESPONSE",
          "The AI provider returned an empty response.",
          true
        );
      }

      return {
        rawText,
        model: this.modelName,
        provider: this.providerName,
      };
    } catch (error) {
      throw normalizeProviderError(error, didTimeout, callerAborted);
    } finally {
      clearTimeout(timer);
      if (request.signal) {
        request.signal.removeEventListener("abort", onCallerAbort);
      }
    }
  }
}
