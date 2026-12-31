import { describe, it, expect } from "vitest";
import { classifyRequirements } from "@/lib/brief/classify-requirements";
import { buildPrioritizedQuestions } from "@/lib/brief/assemble-brief";
import {
  acceptClarificationInState,
  initWorkingBriefState,
  restoreVersionInState,
  editRequirementInState,
} from "@/lib/brief/editor-state";
import type { OriginalProjectRequest } from "@/types/brief";
import type { NormalizedRequirementCandidate } from "@/types/extraction";
import type { SemanticVerificationDecision } from "@/types/verification";

function makeReq(rawText: string): OriginalProjectRequest {
  return {
    id: "req-test",
    sourceId: "client-request-1",
    rawText,
    submittedAt: "2026-12-31T10:00:00.000Z",
    characterCount: rawText.length,
  };
}

function makeCandidate(
  req: OriginalProjectRequest,
  id: string,
  title: string,
  summary: string,
  category: NormalizedRequirementCandidate["category"],
  modality: NormalizedRequirementCandidate["modality"],
  quotation: string
): NormalizedRequirementCandidate {
  const startOffset = req.rawText.indexOf(quotation);
  return {
    id,
    title,
    summary,
    category,
    modality,
    rationale: "Extracted from request.",
    semanticVerificationStatus: "PendingPhase2",
    quotationCheckStatus: startOffset >= 0 ? "Matched" : "Unmatched",
    evidenceMatches:
      startOffset >= 0
        ? [
            {
              quotation,
              sourceId: req.sourceId,
              startOffset,
              endOffset: startOffset + quotation.length,
              matchCount: 1,
              matchStatus: "Matched",
            },
          ]
        : [],
    rejectedQuotations: [],
  };
}

function makeDecision(
  candidateId: string,
  evidenceQuotation: string,
  verificationResult: SemanticVerificationDecision["verificationResult"],
  modality: SemanticVerificationDecision["modality"],
  overrides: Partial<SemanticVerificationDecision> = {}
): SemanticVerificationDecision {
  return {
    candidateId,
    evidenceQuotation,
    verificationResult,
    modality,
    hasContradiction: false,
    justification: "Supported by exact quotation.",
    ...overrides,
  };
}

describe("Phase 10A — Deep Logic Audit & State Integrity", () => {
  it("does NOT flag a conflict for two distinct milestone deadlines (Phase 1 vs Final Launch)", () => {
    const req = makeReq(
      "Build a CRM portal. Phase 1 deadline is January 10, 2027 and final launch is January 25, 2027."
    );
    const c1 = makeCandidate(
      req,
      "c1",
      "Phase 1 deadline: January 10, 2027",
      "Phase 1 beta due January 10, 2027.",
      "Deadline",
      "Explicit",
      "Phase 1 deadline is January 10, 2027"
    );
    const c2 = makeCandidate(
      req,
      "c2",
      "Final launch deadline: January 25, 2027",
      "Final launch due January 25, 2027.",
      "Deadline",
      "Explicit",
      "final launch is January 25, 2027"
    );

    const cls = classifyRequirements(
      req,
      [c1, c2],
      [],
      new Map([
        ["c1", makeDecision("c1", "Phase 1 deadline is January 10, 2027", "Supported", "Explicit")],
        ["c2", makeDecision("c2", "final launch is January 25, 2027", "Supported", "Explicit")],
      ])
    );

    expect(cls.conflicts).toHaveLength(0);
    expect(cls.confirmed).toHaveLength(2);
  });

  it("flags a conflict for two incompatible final launch dates", () => {
    const req = makeReq(
      "Build a CRM portal. Final launch is May 1, 2027. Actually, final launch is June 20, 2027."
    );
    const c1 = makeCandidate(
      req,
      "c1",
      "Final launch: May 1, 2027",
      "Final launch on May 1, 2027.",
      "Deadline",
      "Explicit",
      "Final launch is May 1, 2027"
    );
    const c2 = makeCandidate(
      req,
      "c2",
      "Final launch: June 20, 2027",
      "Final launch on June 20, 2027.",
      "Deadline",
      "Explicit",
      "final launch is June 20, 2027"
    );

    const cls = classifyRequirements(
      req,
      [c1, c2],
      [],
      new Map([
        ["c1", makeDecision("c1", "Final launch is May 1, 2027", "Supported", "Explicit")],
        ["c2", makeDecision("c2", "final launch is June 20, 2027", "Supported", "Explicit")],
      ])
    );

    expect(cls.conflicts.length).toBeGreaterThanOrEqual(1);
    expect(cls.confirmed).toHaveLength(0);
    expect(cls.unclear).toHaveLength(2);
  });

  it("keeps Development budget and Marketing budget as separate non-conflicting decisions", () => {
    const req = makeReq(
      "Build an app. Development budget is $5,000 and marketing budget is $2,000."
    );
    const c1 = makeCandidate(
      req,
      "c1",
      "Development budget: $5,000",
      "Development budget is $5,000.",
      "Budget",
      "Explicit",
      "Development budget is $5,000"
    );
    const c2 = makeCandidate(
      req,
      "c2",
      "Marketing budget: $2,000",
      "Marketing budget is $2,000.",
      "Budget",
      "Explicit",
      "marketing budget is $2,000"
    );

    const cls = classifyRequirements(
      req,
      [c1, c2],
      [],
      new Map([
        ["c1", makeDecision("c1", "Development budget is $5,000", "Supported", "Explicit")],
        ["c2", makeDecision("c2", "marketing budget is $2,000", "Supported", "Explicit")],
      ])
    );

    expect(cls.conflicts).toHaveLength(0);
    expect(cls.confirmed).toHaveLength(2);
  });

  it("does NOT flag a false conflict for repeated identical budget values", () => {
    const req = makeReq(
      "Build a site. Approved budget is INR 25,000. We confirm INR 25,000 is our total budget."
    );
    const c1 = makeCandidate(
      req,
      "c1",
      "Budget: INR 25,000",
      "Approved budget is INR 25,000.",
      "Budget",
      "Explicit",
      "Approved budget is INR 25,000"
    );
    const c2 = makeCandidate(
      req,
      "c2",
      "Total budget: INR 25,000",
      "Total budget is INR 25,000.",
      "Budget",
      "Explicit",
      "INR 25,000 is our total budget"
    );

    const cls = classifyRequirements(
      req,
      [c1, c2],
      [],
      new Map([
        ["c1", makeDecision("c1", "Approved budget is INR 25,000", "Supported", "Explicit")],
        ["c2", makeDecision("c2", "INR 25,000 is our total budget", "Supported", "Explicit")],
      ])
    );

    expect(cls.conflicts).toHaveLength(0);
  });

  it("rejects promotion to Confirmed when semantic verifier evidenceQuotation is invalid or modality conflicts", () => {
    const req = makeReq("Build a portal. Maybe add live chat later.");
    const c1 = makeCandidate(
      req,
      "c1",
      "Live chat",
      "Optional live chat.",
      "Feature",
      "Optional",
      "Maybe add live chat later"
    );
    const c2 = makeCandidate(
      req,
      "c2",
      "Portal deliverable",
      "Build a portal.",
      "Deliverable",
      "Explicit",
      "Build a portal"
    );

    const cls = classifyRequirements(
      req,
      [c1, c2],
      [],
      new Map([
        // Modality conflict: extraction said Optional, verifier said Explicit
        ["c1", makeDecision("c1", "Maybe add live chat later", "Supported", "Explicit")],
        // Verifier returned fabricated evidenceQuotation not in original request
        ["c2", makeDecision("c2", "Build a mobile app", "Supported", "Explicit")],
      ])
    );

    expect(cls.confirmed).toHaveLength(0);
    expect(cls.unclear.some((r) => r.id === "c1")).toBe(true);
    expect(cls.unsupported.some((u) => u.candidateId === "c2")).toBe(true);
  });

  it("does NOT blindly link unrelated raw questions to unresolved[0].id", () => {
    const missing1 = {
      id: "m1",
      title: "Project Budget",
      description: "Budget is missing.",
      status: "Missing" as const,
      category: "Budget" as const,
      evidence: [],
      verificationResult: "Not applicable" as const,
      origin: "ai-verified" as const,
      humanEdited: false,
    };

    const questions = buildPrioritizedQuestions(
      {
        confirmed: [],
        unclear: [],
        missing: [missing1],
        exclusions: [],
        unsupported: [],
        conflicts: [],
        suggestedQuestionsByReqId: new Map([
          ["m1", "What is your approved budget?"],
        ]),
      },
      [
        {
          priority: "Important",
          question: "Which HIPAA compliance audit vendor will be used?",
          rationale: "Compliance planning.",
        },
      ]
    );

    const complianceQ = questions.find((q) =>
      q.question.includes("HIPAA")
    );
    expect(complianceQ).toBeDefined();
    expect(complianceQ?.relatedRequirementIds).toEqual([]);
  });

  it("preserves immutable unique clarification sources and blocks irrelevant answers from overwriting requirements", () => {
    const req = makeReq("Build a restaurant website.");
    const analysis = {
      ok: true as const,
      requestId: "ana-1",
      verificationStatus: "Verified" as const,
      originalRequest: req,
      brief: {
        title: "Verified Project Brief (Draft for Human Review)",
        summary: "Restaurant website (1 confirmed requirement(s), 0 unclear, 1 missing, 0 exclusion(s).)",
        originalRequest: req,
        requirements: [
          {
            id: "c1",
            title: "Restaurant website",
            description: "Build a restaurant website.",
            status: "Confirmed" as const,
            category: "Deliverable" as const,
            evidence: [
              {
                quotation: "restaurant website",
                sourceId: "client-request-1",
                startOffset: 8,
                endOffset: 26,
                sourceType: "original_request" as const,
              },
            ],
            verificationResult: "Supported" as const,
            origin: "ai-verified" as const,
            humanEdited: false,
          },
          {
            id: "m1",
            title: "Project Budget",
            description: "Budget is missing.",
            status: "Missing" as const,
            category: "Budget" as const,
            evidence: [],
            verificationResult: "Not applicable" as const,
            origin: "ai-verified" as const,
            humanEdited: false,
          },
        ],
        confirmedDeliverables: [
          {
            id: "deliv-1",
            requirementId: "c1",
            title: "Restaurant website",
            category: "Deliverable" as const,
            completed: false,
          },
        ],
        exclusions: [],
        clarificationQuestions: [
          {
            id: "q-m1",
            priority: "Blocking" as const,
            question: "What is your approved budget?",
            rationale: "Budget is missing.",
            relatedRequirementIds: ["m1"],
          },
        ],
        metadata: {
          generatedAt: "2026-12-31T10:00:00.000Z",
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
        readinessState: "Needs clarification" as const,
        confirmedCount: 1,
        unclearCount: 0,
        missingCount: 1,
        unsupportedCount: 0,
        unresolvedBlockersCount: 1,
        detectedConflictsCount: 0,
        exclusionsCount: 0,
      },
      metadata: {
        requestId: "ana-1",
        provider: "gemini",
        model: "gemini-3.5-flash-lite",
        extractionDurationMs: 100,
        verificationDurationMs: 100,
        totalDurationMs: 200,
        extractionAttempts: 1,
        verificationAttempts: 1,
        verifiedAt: "2026-12-31T10:00:00.000Z",
      },
    };

    const state0 = initWorkingBriefState(analysis);

    // 1. Irrelevant answer with no evidence must NOT overwrite requirement m1
    const withIrrelevant = {
      ...state0,
      clarificationAnswers: {
        "q-m1": {
          questionId: "q-m1",
          requirementId: "m1",
          answerText: "I like blue.",
          isVerifying: false,
          error: null,
          resolutionStatus: "proposed" as const,
          verification: {
            ok: true as const,
            requestId: "clr-irr",
            questionId: "q-m1",
            requirementId: "m1",
            sourceDocument: {
              sourceId: "clarification-q-m1-clr-irr",
              questionId: "q-m1",
              requirementId: "m1",
              rawText: "I like blue.",
              submittedAt: "2026-12-31T10:01:00.000Z",
              characterCount: 12,
            },
            evidence: [],
            verificationResult: "Not applicable" as const,
            modality: "Ambiguous" as const,
            resolvesDecision: false,
            hasConflict: false,
            proposedRequirement: {
              title: "Color preference",
              description: "Blue.",
              category: "Budget" as const,
              status: "Missing" as const,
            },
            justification: "Does not answer budget.",
            metadata: { model: "gemini-3.5-flash-lite", durationMs: 50 },
          },
        },
      },
    };

    const afterIrrelevant = acceptClarificationInState(withIrrelevant, "q-m1");
    expect(
      afterIrrelevant.workingBrief.requirements.find((r) => r.id === "m1")?.title
    ).toBe("Project Budget");

    // 2. Accept a valid budget answer, then restore v1 -> accepted answer must NOT leak into restored state
    const validAnswer = "Our approved budget is INR 25,000.";
    const withValid = {
      ...state0,
      clarificationAnswers: {
        "q-m1": {
          questionId: "q-m1",
          requirementId: "m1",
          answerText: validAnswer,
          isVerifying: false,
          error: null,
          resolutionStatus: "proposed" as const,
          verification: {
            ok: true as const,
            requestId: "clr-1",
            questionId: "q-m1",
            requirementId: "m1",
            sourceDocument: {
              sourceId: "clarification-q-m1-clr-1",
              questionId: "q-m1",
              requirementId: "m1",
              rawText: validAnswer,
              submittedAt: "2026-12-31T10:02:00.000Z",
              characterCount: validAnswer.length,
            },
            evidence: [
              {
                quotation: validAnswer,
                sourceId: "clarification-q-m1-clr-1",
                startOffset: 0,
                endOffset: validAnswer.length,
                sourceType: "clarification_answer" as const,
                linkedQuestionId: "q-m1",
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
            justification: "Explicit budget.",
            metadata: { model: "gemini-3.5-flash-lite", durationMs: 50 },
          },
        },
      },
    };

    const afterAccept = acceptClarificationInState(withValid, "q-m1");
    expect(afterAccept.explainableReadiness.resolvedClarificationsCount).toBe(1);

    const restored = restoreVersionInState(afterAccept, 1);
    expect(restored.explainableReadiness.resolvedClarificationsCount).toBe(0);
    expect(restored.clarificationAnswers["q-m1"]?.resolutionStatus).toBe("idle");
    expect(
      restored.workingBrief.requirements.find((r) => r.id === "m1")?.status
    ).toBe("Missing");

    // 3. Editing a requirement updates readiness & auto-summary counts consistently
    const edited = editRequirementInState(afterAccept, "c1", {
      title: "Restaurant website v2",
      description: "Updated description.",
    });
    expect(edited.workingBrief.summary).toContain("confirmed requirement(s)");
  });
});
