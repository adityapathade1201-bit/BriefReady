import { z } from "zod";

const DEFAULT_MAX_INPUT_CHARACTERS = 10000;
const DEFAULT_AI_REQUEST_TIMEOUT_MS = 30000;
const DEFAULT_GEMINI_MODEL = "gemini-3.5-flash-lite";

const baseEnvSchema = z.object({
  MAX_INPUT_CHARACTERS: z.coerce
    .number()
    .int()
    .min(500)
    .max(100000)
    .default(DEFAULT_MAX_INPUT_CHARACTERS),
  AI_REQUEST_TIMEOUT_MS: z.coerce
    .number()
    .int()
    .min(1000)
    .max(120000)
    .default(DEFAULT_AI_REQUEST_TIMEOUT_MS),
  GEMINI_MODEL: z.string().trim().optional(),
  GEMINI_API_KEY: z.string().trim().optional(),
});

const aiEnvSchema = z.object({
  GEMINI_API_KEY: z
    .string()
    .trim()
    .min(1, "GEMINI_API_KEY is required on the server to run AI analysis."),
  GEMINI_MODEL: z
    .string()
    .trim()
    .min(1)
    .default(DEFAULT_GEMINI_MODEL),
  MAX_INPUT_CHARACTERS: z.coerce
    .number()
    .int()
    .min(500)
    .max(100000)
    .default(DEFAULT_MAX_INPUT_CHARACTERS),
  AI_REQUEST_TIMEOUT_MS: z.coerce
    .number()
    .int()
    .min(1000)
    .max(120000)
    .default(DEFAULT_AI_REQUEST_TIMEOUT_MS),
});

export interface PublicAppConfig {
  maxInputCharacters: number;
  aiRequestTimeoutMs: number;
  aiConfigured: boolean;
}

export interface AiServerConfig {
  geminiApiKey: string;
  geminiModel: string;
  maxInputCharacters: number;
  aiRequestTimeoutMs: number;
}

function assertServerOnly(): void {
  if (typeof window !== "undefined") {
    throw new Error("Server environment configuration cannot be accessed in the browser.");
  }
}

/**
 * Returns safe, non-secret runtime configuration for health checks and UI limits.
 * Works even when GEMINI_API_KEY is not configured.
 */
export function getPublicAppConfig(): PublicAppConfig {
  assertServerOnly();

  const parsed = baseEnvSchema.safeParse({
    MAX_INPUT_CHARACTERS: process.env.MAX_INPUT_CHARACTERS || undefined,
    AI_REQUEST_TIMEOUT_MS: process.env.AI_REQUEST_TIMEOUT_MS || undefined,
    GEMINI_MODEL: process.env.GEMINI_MODEL || undefined,
    GEMINI_API_KEY: process.env.GEMINI_API_KEY || undefined,
  });

  if (!parsed.success) {
    return {
      maxInputCharacters: DEFAULT_MAX_INPUT_CHARACTERS,
      aiRequestTimeoutMs: DEFAULT_AI_REQUEST_TIMEOUT_MS,
      aiConfigured: false,
    };
  }

  return {
    maxInputCharacters: parsed.data.MAX_INPUT_CHARACTERS,
    aiRequestTimeoutMs: parsed.data.AI_REQUEST_TIMEOUT_MS,
    aiConfigured: Boolean(parsed.data.GEMINI_API_KEY && parsed.data.GEMINI_API_KEY.length > 0),
  };
}

/**
 * Validates and returns full AI configuration on the server when AI functionality is invoked.
 * Throws an Error if GEMINI_API_KEY is missing or invalid.
 */
export function getAiServerConfig(): AiServerConfig {
  assertServerOnly();

  const parsed = aiEnvSchema.safeParse({
    GEMINI_API_KEY: process.env.GEMINI_API_KEY ?? "",
    GEMINI_MODEL: process.env.GEMINI_MODEL || DEFAULT_GEMINI_MODEL,
    MAX_INPUT_CHARACTERS: process.env.MAX_INPUT_CHARACTERS || undefined,
    AI_REQUEST_TIMEOUT_MS: process.env.AI_REQUEST_TIMEOUT_MS || undefined,
  });

  if (!parsed.success) {
    const details = parsed.error.issues.map((issue) => issue.message).join("; ");
    throw new Error(`Invalid AI server configuration: ${details}`);
  }

  return {
    geminiApiKey: parsed.data.GEMINI_API_KEY,
    geminiModel: parsed.data.GEMINI_MODEL,
    maxInputCharacters: parsed.data.MAX_INPUT_CHARACTERS,
    aiRequestTimeoutMs: parsed.data.AI_REQUEST_TIMEOUT_MS,
  };
}
