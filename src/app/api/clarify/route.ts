import { randomUUID } from "node:crypto";
import { NextResponse } from "next/server";
import { getPublicAppConfig } from "@/config/env";
import { AiProviderError } from "@/lib/ai/provider";
import {
  MAX_CLARIFICATION_ANSWER_CHARACTERS,
  verifyClarificationAnswer,
} from "@/lib/ai/verify-clarification";
import {
  acquireConcurrencySlot,
  checkDistributedQuota,
  extractTrustedClientKey,
} from "@/lib/security/rate-guard";
import { ClarificationVerifyRequestSchema } from "@/schemas/clarification";
import type { AnalyzeErrorCode, AnalyzeErrorResponse } from "@/types/extraction";

export const maxDuration = 30;
const MAX_REQUEST_BODY_BYTES = 32 * 1024;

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
  const contentType = request.headers.get("content-type") ?? "";
  if (!contentType.toLowerCase().includes("application/json")) {
    return errorResponse(
      requestId,
      "INVALID_JSON",
      "Content-Type must be application/json.",
      false,
      415
    );
  }

  const contentLength = Number(request.headers.get("content-length") ?? 0);
  if (contentLength > MAX_REQUEST_BODY_BYTES) {
    return errorResponse(
      requestId,
      "INPUT_TOO_LONG",
      "Request payload exceeds maximum allowed size.",
      false,
      413
    );
  }

  let rawBody: string;
  try {
    rawBody = await request.text();
  } catch {
    return errorResponse(
      requestId,
      "INVALID_JSON",
      "Unable to read request body.",
      false,
      400
    );
  }

  if (Buffer.byteLength(rawBody, "utf8") > MAX_REQUEST_BODY_BYTES) {
    return errorResponse(
      requestId,
      "INPUT_TOO_LONG",
      "Request payload exceeds the maximum allowed size.",
      false,
      413
    );
  }

  let body: unknown;
  try {
    body = JSON.parse(rawBody);
  } catch {
    return errorResponse(
      requestId,
      "INVALID_JSON",
      "Malformed JSON request body.",
      false,
      400
    );
  }

  const clientIp = extractTrustedClientKey(request);

  // /api/clarify executes 1 bounded Gemini verification step with at most 1 retry (2 worst-case calls).
  const quota = await checkDistributedQuota(clientIp, 2);
  if (!quota.allowed) {
    const isUnavailable = quota.reason === "DISTRIBUTED_STORE_UNAVAILABLE";
    const res = errorResponse(
      requestId,
      isUnavailable ? "RATE_LIMITED" : "RATE_LIMITED",
      isUnavailable
        ? `Rate-limiting service is temporarily unavailable. Please retry in ${quota.retryAfterSeconds} seconds.`
        : `Clarification quota limit reached. Please retry in ${quota.retryAfterSeconds} seconds.`,
      true,
      isUnavailable ? 503 : 429
    );
    res.headers.set("Retry-After", String(quota.retryAfterSeconds));
    return res;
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
  const releaseSlot = acquireConcurrencySlot();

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
  } finally {
    releaseSlot();
  }
}
