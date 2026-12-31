import { describe, it, expect, vi, afterEach } from "vitest";
import { POST as analyzePost } from "@/app/api/analyze/route";
import { POST as clarifyPost } from "@/app/api/clarify/route";
import { checkDistributedQuota } from "@/lib/security/rate-guard";
import { buildPrioritizedQuestions } from "@/lib/brief/assemble-brief";
import type { ExtractedRequirement } from "@/types/brief";

describe("Phase 9 Pre-Evaluation Release Gate", () => {
  const originalVercelEnv = process.env.VERCEL_ENV;
  const originalRedisUrl = process.env.UPSTASH_REDIS_REST_URL;
  const originalRedisToken = process.env.UPSTASH_REDIS_REST_TOKEN;
  const originalFetch = globalThis.fetch;

  afterEach(() => {
    process.env.VERCEL_ENV = originalVercelEnv;
    process.env.UPSTASH_REDIS_REST_URL = originalRedisUrl;
    process.env.UPSTASH_REDIS_REST_TOKEN = originalRedisToken;
    globalThis.fetch = originalFetch;
    vi.restoreAllMocks();
  });

  it("enforces raw body byte-size limit on /api/analyze even when Content-Length header is omitted", async () => {
    const oversized = JSON.stringify({
      requestText: "a".repeat(70 * 1024),
    });

    const req = new Request("http://localhost:3000/api/analyze", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
      },
      body: oversized,
    });
    // Ensure content-length is not relied upon
    expect(req.headers.get("content-length")).toBeNull();

    const res = await analyzePost(req);
    expect(res.status).toBe(413);
    const json = await res.json();
    expect(json.ok).toBe(false);
    expect(json.error.code).toBe("INPUT_TOO_LONG");
  });

  it("enforces raw body byte-size limit on /api/clarify even when Content-Length header is omitted", async () => {
    const oversized = JSON.stringify({
      questionId: "q-1",
      answerText: "b".repeat(40 * 1024),
    });

    const req = new Request("http://localhost:3000/api/clarify", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
      },
      body: oversized,
    });
    expect(req.headers.get("content-length")).toBeNull();

    const res = await clarifyPost(req);
    expect(res.status).toBe(413);
    const json = await res.json();
    expect(json.ok).toBe(false);
    expect(json.error.code).toBe("INPUT_TOO_LONG");
  });

  it("fails closed in production when Upstash Redis is configured and unreachable", async () => {
    process.env.VERCEL_ENV = "production";
    process.env.UPSTASH_REDIS_REST_URL = "https://example-redis.upstash.io";
    process.env.UPSTASH_REDIS_REST_TOKEN = "test-token";

    globalThis.fetch = vi.fn().mockRejectedValue(new Error("ECONNREFUSED"));

    const result = await checkDistributedQuota("client-prod-1", 4);
    expect(result.allowed).toBe(false);
    expect(result.reason).toBe("DISTRIBUTED_STORE_UNAVAILABLE");
    expect(result.retryAfterSeconds).toBe(30);
  });

  it("does not merge genuinely distinct milestone deadlines during clarification deduplication", () => {
    const req1: ExtractedRequirement = {
      id: "req-phase1",
      title: "Phase 1 beta deadline",
      description: "Target date for Phase 1 beta release is not specified.",
      category: "Deadline",
      status: "Missing",
      evidence: [],
      verificationResult: "Not applicable",
      origin: "ai-verified",
      humanEdited: false,
    };

    const req2: ExtractedRequirement = {
      id: "req-final",
      title: "Final launch deadline",
      description: "Target date for final production launch is not specified.",
      category: "Deadline",
      status: "Missing",
      evidence: [],
      verificationResult: "Not applicable",
      origin: "ai-verified",
      humanEdited: false,
    };

    const deduped = buildPrioritizedQuestions(
      {
        confirmed: [],
        unclear: [],
        missing: [req1, req2],
        exclusions: [],
        unsupported: [],
        conflicts: [],
        suggestedQuestionsByReqId: new Map([
          ["req-phase1", "What is the target deadline for the Phase 1 beta release?"],
          ["req-final", "What is the target deadline for the final launch?"],
        ]),
      },
      []
    );
    expect(deduped).toHaveLength(2);
    expect(deduped.map((q) => q.relatedRequirementIds[0])).toEqual([
      "req-phase1",
      "req-final",
    ]);
  });

  it("still merges genuinely duplicate generic deadline questions", () => {
    const req1: ExtractedRequirement = {
      id: "req-asap",
      title: "Ambiguous timeline: ASAP",
      description: "Client asked for delivery ASAP.",
      category: "Deadline",
      status: "Unclear",
      evidence: [
        {
          quotation: "ASAP",
          sourceId: "original-request",
          startOffset: 0,
          endOffset: 4,
          sourceType: "original_request",
        },
      ],
      verificationResult: "Ambiguous",
      origin: "ai-verified",
      humanEdited: false,
    };

    const req2: ExtractedRequirement = {
      id: "req-missing-dl",
      title: "Delivery deadline",
      description: "Exact delivery date is not specified.",
      category: "Deadline",
      status: "Missing",
      evidence: [],
      verificationResult: "Not applicable",
      origin: "ai-verified",
      humanEdited: false,
    };

    const deduped = buildPrioritizedQuestions(
      {
        confirmed: [],
        unclear: [req1],
        missing: [req2],
        exclusions: [],
        unsupported: [],
        conflicts: [],
        suggestedQuestionsByReqId: new Map([
          ["req-asap", "What specific calendar date does ASAP mean for launch?"],
          ["req-missing-dl", "What is the expected delivery deadline?"],
        ]),
      },
      []
    );
    expect(deduped).toHaveLength(1);
    expect(deduped[0].priority).toBe("Blocking");
    expect(deduped[0].relatedRequirementIds).toEqual([
      "req-asap",
      "req-missing-dl",
    ]);
  });
});
