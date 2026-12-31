import { randomUUID } from "node:crypto";
import { NextResponse } from "next/server";
import { getPublicAppConfig } from "@/config/env";
import { AiProviderError } from "@/lib/ai/provider";
import {
  MAX_CLARIFICATION_ANSWER_CHARACTERS,
  verifyClarificationAnswer,
} from "@/lib/ai/verify-clarification";
import { checkRateLimit } from "@/lib/security/rate-guard";
import { ClarificationVerifyRequestSchema } from "@/schemas/clarification";
import type { AnalyzeErrorCode, AnalyzeErrorResponse } from "@/types/extraction";

export const maxDuration = 30;

function errorResponse(
  requestId: string,
  code: AnalyzeErrorCode,
  message: string,
  retryable: boolean,
  status: number
): NextResponse<AnalyzeErrorResponse> {
  return NextResponse.json(
    {
      ok: false,
      requestId,
      error: { code, message, retryable },
    },
    { status }
  );
}

export async function POST(request: Request) {
  const requestId = `clr-${randomUUID()}`;
  const clientIp =
    request.headers.get("x-forwarded-for")?.split(",")[0]?.trim() ||
    "local-client";

  const rate = checkRateLimit(clientIp);
  if (!rate.allowed) {
    return errorResponse(
      requestId,
      "RATE_LIMITED",
      `Too many requests. Please retry in ${rate.retryAfterSeconds} seconds.`,
      true,
      429
    );
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return errorResponse(
      requestId,
      "INVALID_JSON",
      "Malformed JSON request body.",
      false,
      400
    );
  }

  const parsed = ClarificationVerifyRequestSchema.safeParse(body);
  if (!parsed.success) {
    return errorResponse(
      requestId,
      "INVALID_JSON",
      "Invalid clarification verification request payload.",
      false,
      400
    );
  }

  if (parsed.data.answerText.trim().length === 0) {
    return errorResponse(
      requestId,
      "EMPTY_INPUT",
      "Please enter a client clarification answer before verifying.",
      false,
      400
    );
  }

  if (parsed.data.answerText.length > MAX_CLARIFICATION_ANSWER_CHARACTERS) {
    return errorResponse(
      requestId,
      "INPUT_TOO_LONG",
      `Clarification answer exceeds ${MAX_CLARIFICATION_ANSWER_CHARACTERS.toLocaleString()} characters.`,
      false,
      413
    );
  }

  const config = getPublicAppConfig();

  try {
    const result = await verifyClarificationAnswer({
      requestId,
      input: parsed.data,
      timeoutMs: config.aiRequestTimeoutMs,
      signal: request.signal,
    });
    return NextResponse.json(result, { status: 200 });
  } catch (error) {
    if (error instanceof AiProviderError) {
      const status =
        error.code === "AI_NOT_CONFIGURED"
          ? 503
          : error.code === "AI_TIMEOUT"
            ? 504
            : error.code === "AI_RATE_LIMITED"
              ? 429
              : 502;
      return errorResponse(
        requestId,
        error.code === "AI_CANCELLED" ? "AI_TIMEOUT" : error.code,
        error.message,
        error.retryable,
        status
      );
    }

    return errorResponse(
      requestId,
      "INTERNAL_ERROR",
      "An unexpected error occurred while verifying the clarification answer.",
      true,
      500
    );
  }
}
