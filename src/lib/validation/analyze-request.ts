import { randomUUID } from "node:crypto";
import type { OriginalProjectRequest } from "@/types/brief";
import type { AnalyzeErrorCode } from "@/types/extraction";

export interface ValidationSuccess {
  ok: true;
  originalRequest: OriginalProjectRequest;
}

export interface ValidationFailure {
  ok: false;
  code: AnalyzeErrorCode;
  status: number;
  message: string;
}

export function validateAnalyzeInput(
  rawBody: unknown,
  maxInputCharacters: number
): ValidationSuccess | ValidationFailure {
  if (
    typeof rawBody !== "object" ||
    rawBody === null ||
    !("requestText" in rawBody) ||
    typeof (rawBody as { requestText: unknown }).requestText !== "string"
  ) {
    return {
      ok: false,
      code: "INVALID_JSON",
      status: 400,
      message: "Request body must be a JSON object with a string 'requestText' field.",
    };
  }

  const rawText = (rawBody as { requestText: string }).requestText;
  if (rawText.trim().length === 0) {
    return {
      ok: false,
      code: "EMPTY_INPUT",
      status: 400,
      message: "Please enter a client project request before analyzing.",
    };
  }

  if (rawText.length > maxInputCharacters) {
    return {
      ok: false,
      code: "INPUT_TOO_LONG",
      status: 413,
      message: `Project request exceeds the maximum allowed length of ${maxInputCharacters.toLocaleString()} characters.`,
    };
  }

  const originalRequest: OriginalProjectRequest = Object.freeze({
    id: `req-${randomUUID()}`,
    sourceId: "client-request-1",
    rawText,
    submittedAt: new Date().toISOString(),
    characterCount: rawText.length,
  });

  return {
    ok: true,
    originalRequest,
  };
}
