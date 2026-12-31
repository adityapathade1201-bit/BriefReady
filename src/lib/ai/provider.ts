import type { Schema } from "@google/genai";

export type AiProviderErrorCode =
  | "AI_NOT_CONFIGURED"
  | "AI_TIMEOUT"
  | "AI_RATE_LIMITED"
  | "AI_INVALID_RESPONSE"
  | "AI_PROVIDER_ERROR"
  | "AI_CANCELLED";

export class AiProviderError extends Error {
  readonly code: AiProviderErrorCode;
  readonly retryable: boolean;

  constructor(
    code: AiProviderErrorCode,
    message: string,
    retryable: boolean
  ) {
    super(message);
    this.name = "AiProviderError";
    this.code = code;
    this.retryable = retryable;
  }
}

export interface StructuredExtractionRequest {
  systemInstruction: string;
  userContent: string;
  responseSchema: Schema;
  maxOutputTokens: number;
  timeoutMs: number;
  signal?: AbortSignal;
}

export interface StructuredExtractionResult {
  rawText: string;
  model: string;
  provider: string;
}

/**
 * Replaceable LLM provider interface for structured JSON extraction.
 */
export interface StructuredLlmProvider {
  readonly providerName: string;
  readonly modelName: string;
  generateStructuredJson(
    request: StructuredExtractionRequest
  ): Promise<StructuredExtractionResult>;
}
