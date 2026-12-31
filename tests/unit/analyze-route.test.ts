// @vitest-environment node
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { POST } from "@/app/api/analyze/route";
import { AiProviderError } from "@/lib/ai/provider";
import { resetRateLimitForTests } from "@/lib/security/rate-guard";

const analyzeAndVerifyMock = vi.hoisted(() => vi.fn());

vi.mock("@/lib/ai/analyze-and-verify", () => ({
  analyzeAndVerifyRequest: analyzeAndVerifyMock,
}));

function makePostRequest(body: string | object) {
  return new Request("http://127.0.0.1:3000/api/analyze", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: typeof body === "string" ? body : JSON.stringify(body),
  });
}

describe("POST /api/analyze", () => {
  const originalMax = process.env.MAX_INPUT_CHARACTERS;

  beforeEach(() => {
    resetRateLimitForTests();
    analyzeAndVerifyMock.mockReset();
  });

  afterEach(() => {
    if (originalMax === undefined) {
      delete process.env.MAX_INPUT_CHARACTERS;
    } else {
      process.env.MAX_INPUT_CHARACTERS = originalMax;
    }
  });

  it("rejects malformed JSON with 400", async () => {
    const res = await POST(makePostRequest("{bad-json"));
    expect(res.status).toBe(400);
    const json = await res.json();
    expect(json.ok).toBe(false);
    expect(json.error.code).toBe("INVALID_JSON");
  });

  it("rejects empty or whitespace-only input with 400", async () => {
    const res = await POST(makePostRequest({ requestText: "   \n  " }));
    expect(res.status).toBe(400);
    const json = await res.json();
    expect(json.ok).toBe(false);
    expect(json.error.code).toBe("EMPTY_INPUT");
  });

  it("rejects excessive input length with 413", async () => {
    process.env.MAX_INPUT_CHARACTERS = "500";
    const res = await POST(makePostRequest({ requestText: "a".repeat(501) }));
    expect(res.status).toBe(413);
    const json = await res.json();
    expect(json.ok).toBe(false);
    expect(json.error.code).toBe("INPUT_TOO_LONG");
  });

  it("maps AI_NOT_CONFIGURED to 503 without leaking secrets", async () => {
    analyzeAndVerifyMock.mockRejectedValueOnce(
      new AiProviderError(
        "AI_NOT_CONFIGURED",
        "AI analysis is not configured on the server.",
        false
      )
    );

    const res = await POST(
      makePostRequest({ requestText: "Build a portfolio website." })
    );
    expect(res.status).toBe(503);
    const json = await res.json();
    expect(json.ok).toBe(false);
    expect(json.error.code).toBe("AI_NOT_CONFIGURED");
    expect(JSON.stringify(json)).not.toContain("GEMINI_API_KEY");
  });

  it("returns 200 with verified brief payload on success", async () => {
    const rawText = "Build a portfolio website.";
    analyzeAndVerifyMock.mockResolvedValueOnce({
      ok: true,
      requestId: "ana-mock-1",
      verificationStatus: "Verified",
      originalRequest: {
        id: "req-1",
        sourceId: "client-request-1",
        rawText,
        submittedAt: "2026-12-31T06:00:00.000Z",
        characterCount: rawText.length,
      },
      brief: {
        title: "Verified Project Brief (Draft for Human Review)",
        summary: "Build a portfolio website.",
        originalRequest: {
          id: "req-1",
          sourceId: "client-request-1",
          rawText,
          submittedAt: "2026-12-31T06:00:00.000Z",
          characterCount: rawText.length,
        },
        requirements: [],
        confirmedDeliverables: [],
        exclusions: [],
        clarificationQuestions: [],
        metadata: {
          generatedAt: "2026-12-31T06:00:01.000Z",
          model: "gemini-3.5-flash-lite",
          hasHumanEdits: false,
        },
      },
      classifications: {
        confirmed: [],
        unclear: [],
        missing: [],
        exclusions: [],
        unsupported: [],
      },
      conflicts: [],
      readiness: {
        readinessState: "Needs clarification",
        confirmedCount: 0,
        unclearCount: 0,
        missingCount: 0,
        unsupportedCount: 0,
        unresolvedBlockersCount: 0,
        detectedConflictsCount: 0,
        exclusionsCount: 0,
      },
      metadata: {
        requestId: "ana-mock-1",
        provider: "gemini",
        model: "gemini-3.5-flash-lite",
        extractionDurationMs: 100,
        verificationDurationMs: 80,
        totalDurationMs: 180,
        extractionAttempts: 1,
        verificationAttempts: 1,
        verifiedAt: "2026-12-31T06:00:01.000Z",
      },
    });

    const res = await POST(makePostRequest({ requestText: rawText }));
    expect(res.status).toBe(200);
    const json = await res.json();
    expect(json.ok).toBe(true);
    expect(json.verificationStatus).toBe("Verified");
  });
});
