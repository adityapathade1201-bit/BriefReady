// @vitest-environment node
import { afterEach, describe, expect, it, vi } from "vitest";
import { POST as analyzePost } from "@/app/api/analyze/route";
import { POST as clarifyPost } from "@/app/api/clarify/route";
import { assembleVerifiedBrief } from "@/lib/brief/assemble-brief";
import {
  acceptClarificationInState,
  initWorkingBriefState,
} from "@/lib/brief/editor-state";
import { computeExplainableReadiness } from "@/lib/brief/readiness";
import { DEMO_SCENARIOS } from "@/lib/demo/scenarios";
import {
  checkDistributedQuota,
  resetRateLimitForTests,
} from "@/lib/security/rate-guard";
import type { OriginalProjectRequest } from "@/types/brief";

describe("Phase 8: Security, Deduplication, and Readiness Applicability", () => {
  afterEach(() => {
    resetRateLimitForTests();
    vi.restoreAllMocks();
    delete process.env.UPSTASH_REDIS_REST_URL;
    delete process.env.UPSTASH_REDIS_REST_TOKEN;
  });

  it("rejects non-JSON Content-Type (415) and oversized Content-Length (413) on /api/analyze and /api/clarify", async () => {
    const analyzeNonJson = await analyzePost(
      new Request("http://127.0.0.1:3000/api/analyze", {
        method: "POST",
        headers: { "Content-Type": "text/plain" },
        body: "hello",
      })
    );
    expect(analyzeNonJson.status).toBe(415);

    const analyzeOversized = await analyzePost(
      new Request("http://127.0.0.1:3000/api/analyze", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "Content-Length": String(70 * 1024),
        },
        body: JSON.stringify({ requestText: "hi" }),
      })
    );
    expect(analyzeOversized.status).toBe(413);

    const clarifyNonJson = await clarifyPost(
      new Request("http://127.0.0.1:3000/api/clarify", {
        method: "POST",
        headers: { "Content-Type": "text/plain" },
        body: "hello",
      })
    );
    expect(clarifyNonJson.status).toBe(415);
  });

  it("enforces distributed Upstash Redis daily and per-minute quotas with Retry-After", async () => {
    process.env.UPSTASH_REDIS_REST_URL = "https://mock-redis.upstash.io";
    process.env.UPSTASH_REDIS_REST_TOKEN = "mock-token";

    vi.spyOn(globalThis, "fetch").mockResolvedValueOnce(
      new Response(
        JSON.stringify([
          { result: 13 }, // clientCount > 12
          { result: 1 },
          { result: 13 }, // globalMinCount
          { result: 1 },
          { result: 13 }, // globalDayCount
          { result: 1 },
        ]),
        { status: 200, headers: { "Content-Type": "application/json" } }
      )
    );

    const res = await checkDistributedQuota("203.0.113.10", 2);
    expect(res.allowed).toBe(false);
    expect(res.reason).toBe("CLIENT_LIMIT");
    expect(res.mode).toBe("upstash-redis");
    expect(res.retryAfterSeconds).toBe(60);

    // Daily quota exceeded
    vi.spyOn(globalThis, "fetch").mockResolvedValueOnce(
      new Response(
        JSON.stringify([
          { result: 2 },
          { result: 1 },
          { result: 2 },
          { result: 1 },
          { result: 501 }, // globalDayCount > 500
          { result: 1 },
        ]),
        { status: 200, headers: { "Content-Type": "application/json" } }
      )
    );

    const dailyRes = await checkDistributedQuota("203.0.113.11", 1);
    expect(dailyRes.allowed).toBe(false);
    expect(dailyRes.reason).toBe("GLOBAL_DAILY_QUOTA");
  });

  it("deduplicates overlapping deadline and budget clarification questions while retaining highest priority", () => {
    const raw = "Build a restaurant website. We need it soon.";
    const originalRequest: OriginalProjectRequest = {
      id: "req-dedup",
      sourceId: "client-request-1",
      rawText: raw,
      submittedAt: "2026-12-31T10:00:00.000Z",
      characterCount: raw.length,
    };

    const assembled = assembleVerifiedBrief({
      projectObjective: "Build a restaurant website.",
      originalRequest,
      classification: {
        confirmed: [
          {
            id: "c-site",
            title: "Restaurant website",
            description: "Build a restaurant website.",
            status: "Confirmed",
            category: "Deliverable",
            evidence: [
              {
                quotation: "Build a restaurant website.",
                sourceId: "client-request-1",
                startOffset: 0,
                endOffset: "Build a restaurant website.".length,
              },
            ],
            verificationResult: "Supported",
            origin: "ai-verified",
            humanEdited: false,
          },
        ],
        unclear: [
          {
            id: "u-deadline",
            title: "Timeline ('soon')",
            description: "Unclear deadline.",
            status: "Unclear",
            category: "Deadline",
            evidence: [
              {
                quotation: "We need it soon.",
                sourceId: "client-request-1",
                startOffset: raw.indexOf("We need it soon."),
                endOffset: raw.length,
              },
            ],
            verificationResult: "Ambiguous",
            origin: "ai-verified",
            humanEdited: false,
          },
        ],
        missing: [
          {
            id: "m-budget",
            title: "Project budget",
            description: "To be confirmed — No budget stated.",
            status: "Missing",
            category: "Budget",
            evidence: [],
            verificationResult: "Not applicable",
            origin: "ai-verified",
            humanEdited: false,
          },
        ],
        exclusions: [],
        unsupported: [],
        conflicts: [],
        suggestedQuestionsByReqId: new Map([
          ["u-deadline", "What is your target launch date?"],
          ["m-budget", "What is your approved budget?"],
        ]),
      },
      rawQuestions: [
        {
          priority: "Important",
          question: "When is the exact deadline for launch?",
          rationale: "Duplicate deadline question.",
        },
        {
          priority: "Refinement",
          question: "What is your budget range or maximum cost?",
          rationale: "Duplicate budget question.",
        },
      ],
      model: "gemini-3.5-flash-lite",
      verificationComplete: true,
    });

    // Should produce exactly 2 questions (1 Deadline, 1 Budget) instead of 4
    expect(assembled.questions).toHaveLength(2);
    expect(assembled.questions.every((q) => q.priority === "Blocking")).toBe(
      true
    );
  });

  it("marks absent core categories as Missing (not Not Applicable) when brief has scope, and keeps empty brief Insufficient", () => {
    const emptyRes = computeExplainableReadiness(
      {
        title: "Empty",
        summary: "Empty",
        originalRequest: DEMO_SCENARIOS[0].offlineSnapshot.originalRequest,
        requirements: [],
        confirmedDeliverables: [],
        exclusions: [],
        clarificationQuestions: [],
        metadata: {
          generatedAt: "2026-12-31T10:00:00.000Z",
          hasHumanEdits: false,
        },
      },
      [],
      true,
      0
    );
    expect(emptyRes.readinessStatus).toBe("Insufficient information");
    expect(emptyRes.readinessScore).toBe(0);

    // Scoped brief with 0 Acceptance criteria items -> Acceptance Criteria is Missing, not Not Applicable
    const scoped = computeExplainableReadiness(
      DEMO_SCENARIOS[0].offlineSnapshot.brief,
      [],
      true,
      0
    );
    const acceptanceCat = scoped.categories.find(
      (c) => c.key === "acceptance"
    );
    expect(acceptanceCat?.status).toBe("Missing");
  });

  it("resolves linked duplicate questions when clarification is accepted without touching unrelated questions", () => {
    const base = initWorkingBriefState(DEMO_SCENARIOS[0].offlineSnapshot);
    const answer = "Our approved budget is INR 25,000.";
    const withProposal = {
      ...base,
      clarificationAnswers: {
        ...base.clarificationAnswers,
        "q-dem-a-2": {
          ...base.clarificationAnswers["q-dem-a-2"],
          answerText: answer,
          resolutionStatus: "proposed" as const,
          verification: {
            ok: true as const,
            requestId: "clr-1",
            questionId: "q-dem-a-2",
            requirementId: "dem-a-6",
            sourceDocument: {
              sourceId: "clarification-q-dem-a-2",
              questionId: "q-dem-a-2",
              requirementId: "dem-a-6",
              rawText: answer,
              submittedAt: "2026-12-31T10:00:00.000Z",
              characterCount: answer.length,
            },
            evidence: [
              {
                quotation: answer,
                sourceId: "clarification-q-dem-a-2",
                startOffset: 0,
                endOffset: answer.length,
                sourceType: "clarification_answer" as const,
                linkedQuestionId: "q-dem-a-2",
              },
            ],
            verificationResult: "Supported" as const,
            modality: "Explicit" as const,
            resolvesDecision: true,
            hasConflict: false,
            proposedRequirement: {
              title: "Approved budget: INR 25,000",
              description: "Approved budget is INR 25,000.",
              category: "Budget" as const,
              status: "Confirmed" as const,
            },
            justification: "Confirmed.",
            metadata: { model: "gemini-3.5-flash-lite", durationMs: 200 },
          },
        },
      },
    };

    const accepted = acceptClarificationInState(withProposal, "q-dem-a-2");
    expect(
      accepted.workingBrief.clarificationQuestions.some(
        (q) => q.id === "q-dem-a-2"
      )
    ).toBe(false);
    // Unrelated timeline question remains
    expect(
      accepted.workingBrief.clarificationQuestions.some(
        (q) => q.id === "q-dem-a-1"
      )
    ).toBe(true);
  });
});
