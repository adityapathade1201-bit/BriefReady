// @vitest-environment node
import { describe, expect, it, vi } from "vitest";
import { POST } from "@/app/api/clarify/route";
import {
  AiProviderError,
  type StructuredLlmProvider,
} from "@/lib/ai/provider";
import { verifyClarificationAnswer } from "@/lib/ai/verify-clarification";
import { resetRateLimitForTests } from "@/lib/security/rate-guard";

describe("Targeted clarification verification & POST /api/clarify", () => {
  it("verifies an explicit budget answer with source-local offsets", async () => {
    const answer = "Our approved budget is INR 25,000.";
    const mockProvider: StructuredLlmProvider = {
      providerName: "mock",
      modelName: "gemini-3.5-flash-lite",
      generateStructuredJson: vi.fn().mockResolvedValue({
        rawText: JSON.stringify({
          quotation: answer,
          verificationResult: "Supported",
          modality: "Explicit",
          resolvesDecision: true,
          hasConflict: false,
          conflictDescription: null,
          proposedTitle: "Approved budget: INR 25,000",
          proposedDescription: "Approved budget is INR 25,000.",
          justification: "Explicitly confirmed.",
        }),
        model: "gemini-3.5-flash-lite",
        provider: "mock",
      }),
    };

    const res = await verifyClarificationAnswer({
      requestId: "clr-t1",
      input: {
        questionId: "q-budget",
        requirementId: "m-budget",
        questionText: "What is the budget?",
        unresolvedTitle: "Project budget",
        unresolvedCategory: "Budget",
        answerText: answer,
        originalRequestText: "Build a restaurant website with online booking.",
        existingConfirmedContext: [],
      },
      provider: mockProvider,
    });

    expect(res.proposedRequirement.status).toBe("Confirmed");
    expect(res.evidence[0].sourceId).toBe("clarification-q-budget-clr-t1");
    expect(res.evidence[0].startOffset).toBe(0);
    expect(res.evidence[0].endOffset).toBe(answer.length);
  });

  it("keeps uncertain budget ('We may consider...') as Unclear, not Confirmed", async () => {
    const answer = "We may consider a budget of INR 25,000.";
    const mockProvider: StructuredLlmProvider = {
      providerName: "mock",
      modelName: "gemini-3.5-flash-lite",
      generateStructuredJson: vi.fn().mockResolvedValue({
        rawText: JSON.stringify({
          quotation: answer,
          verificationResult: "Ambiguous",
          modality: "Optional",
          resolvesDecision: false,
          hasConflict: false,
          conflictDescription: null,
          proposedTitle: "Tentative budget: INR 25,000",
          proposedDescription: "Client may consider INR 25,000.",
          justification: "Tentative language ('may consider').",
        }),
        model: "gemini-3.5-flash-lite",
        provider: "mock",
      }),
    };

    const res = await verifyClarificationAnswer({
      requestId: "clr-t2",
      input: {
        questionId: "q-budget",
        requirementId: "m-budget",
        questionText: "What is the budget?",
        unresolvedTitle: "Project budget",
        unresolvedCategory: "Budget",
        answerText: answer,
        originalRequestText: "Build a restaurant website.",
        existingConfirmedContext: [],
      },
      provider: mockProvider,
    });

    expect(res.proposedRequirement.status).toBe("Unclear");
    expect(res.resolvesDecision).toBe(false);
  });

  it("flags conflicting budget answer without confirming", async () => {
    const answer = "The approved budget is INR 40,000.";
    const mockProvider: StructuredLlmProvider = {
      providerName: "mock",
      modelName: "gemini-3.5-flash-lite",
      generateStructuredJson: vi.fn().mockResolvedValue({
        rawText: JSON.stringify({
          quotation: answer,
          verificationResult: "Ambiguous",
          modality: "Explicit",
          resolvesDecision: false,
          hasConflict: true,
          conflictDescription: "Conflicts with existing confirmed budget INR 25,000.",
          proposedTitle: "Conflicting budget: INR 40,000",
          proposedDescription: "Conflicts with INR 25,000.",
          justification: "Contradicts existing confirmed budget.",
        }),
        model: "gemini-3.5-flash-lite",
        provider: "mock",
      }),
    };

    const res = await verifyClarificationAnswer({
      requestId: "clr-t3",
      input: {
        questionId: "q-budget",
        requirementId: "m-budget",
        questionText: "What is the budget?",
        unresolvedTitle: "Project budget",
        unresolvedCategory: "Budget",
        answerText: answer,
        originalRequestText: "Build a restaurant website.",
        existingConfirmedContext: [
          {
            id: "c-budget",
            title: "Budget INR 25,000",
            category: "Budget",
            description: "INR 25,000",
          },
        ],
      },
      provider: mockProvider,
    });

    expect(res.hasConflict).toBe(true);
    expect(res.proposedRequirement.status).toBe("Unclear");
  });

  it("propagates provider timeout / quota errors safely", async () => {
    const timeoutProvider: StructuredLlmProvider = {
      providerName: "mock",
      modelName: "gemini-3.5-flash-lite",
      generateStructuredJson: vi
        .fn()
        .mockRejectedValue(new AiProviderError("AI_TIMEOUT", "Timed out", true)),
    };

    await expect(
      verifyClarificationAnswer({
        requestId: "clr-to",
        input: {
          questionId: "q-1",
          requirementId: "m-1",
          questionText: "Budget?",
          unresolvedTitle: "Budget",
          unresolvedCategory: "Budget",
          answerText: "INR 25,000",
          originalRequestText: "Build site.",
          existingConfirmedContext: [],
        },
        provider: timeoutProvider,
      })
    ).rejects.toMatchObject({ code: "AI_TIMEOUT" });
  });

  it("validates POST /api/clarify empty answer and malformed JSON", async () => {
    resetRateLimitForTests();
    const badJson = await POST(
      new Request("http://127.0.0.1:3000/api/clarify", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: "{bad",
      })
    );
    expect(badJson.status).toBe(400);

    const emptyAnswer = await POST(
      new Request("http://127.0.0.1:3000/api/clarify", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          questionId: "q-1",
          requirementId: "m-1",
          questionText: "What is the budget?",
          unresolvedTitle: "Budget",
          unresolvedCategory: "Budget",
          answerText: "   ",
          originalRequestText: "Build a website.",
          existingConfirmedContext: [],
        }),
      })
    );
    expect(emptyAnswer.status).toBe(400);
  });
});
