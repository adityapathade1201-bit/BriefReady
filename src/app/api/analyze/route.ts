import { randomUUID } from "node:crypto";
import { NextResponse } from "next/server";
import { getPublicAppConfig } from "@/config/env";
import { analyzeAndVerifyRequest } from "@/lib/ai/analyze-and-verify";
import { AiProviderError } from "@/lib/ai/provider";
import { checkRateLimit } from "@/lib/security/rate-guard";
import { validateAnalyzeInput } from "@/lib/validation/analyze-request";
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
      error: {
        code,
        message,
        retryable,
      },
    },
    { status }
  );
}

function mapProviderErrorStatus(code: AiProviderError["code"]): {
  status: number;
  apiCode: AnalyzeErrorCode;
} {
  switch (code) {
    case "AI_NOT_CONFIGURED":
      return { status: 503, apiCode: "AI_NOT_CONFIGURED" };
    case "AI_TIMEOUT":
      return { status: 504, apiCode: "AI_TIMEOUT" };
    case "AI_RATE_LIMITED":
      return { status: 429, apiCode: "AI_RATE_LIMITED" };
    case "AI_INVALID_RESPONSE":
      return { status: 502, apiCode: "AI_INVALID_RESPONSE" };
    case "AI_CANCELLED":
      return { status: 408, apiCode: "AI_TIMEOUT" };
    case "AI_PROVIDER_ERROR":
    default:
      return { status: 502, apiCode: "AI_PROVIDER_ERROR" };
  }
}

export async function POST(request: Request) {
  const requestId = `ana-${randomUUID()}`;
  const clientIp =
    request.headers.get("x-forwarded-for")?.split(",")[0]?.trim() ||
    "local-client";

  const rate = checkRateLimit(clientIp);
  if (!rate.allowed) {
    return errorResponse(
      requestId,
      "RATE_LIMITED",
      `Too many analysis requests. Please retry in ${rate.retryAfterSeconds} seconds.`,
      true,
      429
    );
  }

  let parsedBody: unknown;
  try {
    parsedBody = await request.json();
  } catch {
    return errorResponse(
      requestId,
      "INVALID_JSON",
      "Malformed JSON request body.",
      false,
      400
    );
  }

  const config = getPublicAppConfig();
  const validation = validateAnalyzeInput(
    parsedBody,
    config.maxInputCharacters
  );
  if (!validation.ok) {
    return errorResponse(
      requestId,
      validation.code,
      validation.message,
      false,
      validation.status
    );
  }

  try {
    const result = await analyzeAndVerifyRequest({
      requestId,
      originalRequest: validation.originalRequest,
      timeoutMs: config.aiRequestTimeoutMs,
      signal: request.signal,
    });

    return NextResponse.json(result, { status: 200 });
  } catch (error) {
    if (error instanceof AiProviderError) {
      const mapped = mapProviderErrorStatus(error.code);
      return errorResponse(
        requestId,
        mapped.apiCode,
        error.message,
        error.retryable,
        mapped.status
      );
    }

    return errorResponse(
      requestId,
      "INTERNAL_ERROR",
      "An unexpected server error occurred while analyzing the request.",
      true,
      500
    );
  }
}
