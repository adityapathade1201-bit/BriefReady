import { describe, expect, it } from "vitest";
import {
  acceptClarificationInState,
  addManualRequirementInState,
  declineClarificationInState,
  editRequirementInState,
  initWorkingBriefState,
  removeManualRequirementInState,
  resetWorkingBriefInState,
  restoreRequirementInState,
  toggleDeliverableCompletionInState,
  updateBriefOverviewInState,
} from "@/lib/brief/editor-state";
import {
  formatBriefAsJson,
  formatBriefAsMarkdown,
  formatDeliverablesChecklist,
  formatQuestionsForClient,
  sanitizeExportFilename,
} from "@/lib/brief/export-brief";
import type { ClarificationVerifySuccessResponse } from "@/types/clarification";
import type { VerifiedAnalyzeSuccessResponse } from "@/types/verification";

const RAW =
  "Build a restaurant website with online booking. No online payments for now.";

function makeAnalysis(): VerifiedAnalyzeSuccessResponse {
  return {
    ok: true,
    requestId: "ana-ed-1",
    verificationStatus: "Verified",
    originalRequest: {
      id: "req-ed-1",
      sourceId: "client-request-1",
      rawText: RAW,
      submittedAt: "2026-12-31T08:00:00.000Z",
      characterCount: RAW.length,
    },
    brief: {
      title: "Verified Project Brief",
      summary: "Restaurant website with online booking.",
      originalRequest: {
        id: "req-ed-1",
        sourceId: "client-request-1",
        rawText: RAW,
        submittedAt: "2026-12-31T08:00:00.000Z",
        characterCount: RAW.length,
      },
      requirements: [
        {
          id: "c-1",
          title: "Restaurant website",
          description: "Build a restaurant website.",
          status: "Confirmed",
          category: "Deliverable",
          evidence: [
            {
              quotation: "Build a restaurant website",
              sourceId: "client-request-1",
              startOffset: 0,
              endOffset: "Build a restaurant website".length,
            },
          ],
          verificationResult: "Supported",
          origin: "ai-verified",
          humanEdited: false,
        },
        {
          id: "m-budget",
          title: "Project budget",
          description: "To be confirmed — No budget specified.",
          status: "Missing",
          category: "Budget",
          evidence: [],
          verificationResult: "Not applicable",
          origin: "ai-verified",
          humanEdited: false,
        },
      ],
      confirmedDeliverables: [
        {
          id: "deliv-1",
          requirementId: "c-1",
          title: "Restaurant website",
          category: "Deliverable",
          completed: false,
        },
      ],
      exclusions: [
        {
          id: "ex-1",
          title: "No online payments",
          description: "Online payments excluded.",
          status: "Confirmed",
          category: "Exclusion",
          evidence: [
            {
              quotation: "No online payments for now.",
              sourceId: "client-request-1",
              startOffset: RAW.indexOf("No online payments for now."),
              endOffset:
                RAW.indexOf("No online payments for now.") +
                "No online payments for now.".length,
            },
          ],
          verificationResult: "Supported",
          origin: "ai-verified",
          humanEdited: false,
        },
      ],
      clarificationQuestions: [
        {
          id: "q-budget",
          priority: "Blocking",
          question: "What is the approved budget?",
          rationale: "Budget is missing.",
          relatedRequirementIds: ["m-budget"],
        },
      ],
      metadata: {
        generatedAt: "2026-12-31T08:00:01.000Z",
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
      confirmedCount: 1,
      unclearCount: 0,
      missingCount: 1,
      unsupportedCount: 0,
      unresolvedBlockersCount: 1,
      detectedConflictsCount: 0,
      exclusionsCount: 1,
    },
    metadata: {
      requestId: "ana-ed-1",
      provider: "gemini",
      model: "gemini-3.5-flash-lite",
      extractionDurationMs: 100,
      verificationDurationMs: 100,
      totalDurationMs: 200,
      extractionAttempts: 1,
      verificationAttempts: 1,
      verifiedAt: "2026-12-31T08:00:01.000Z",
    },
  };
}

describe("Editor state and export utilities", () => {
  it("downgrades Confirmed requirement to Unclear on human edit, preserves provenance, and restores original", () => {
    const state0 = initWorkingBriefState(makeAnalysis());

    const state1 = editRequirementInState(state0, "c-1", {
      title: "Multi-page restaurant website with blog",
      description: "Build a multi-page website with blog.",
    });

    const edited = state1.workingBrief.requirements.find((r) => r.id === "c-1");
    expect(edited?.origin).toBe("human-edited");
    expect(edited?.humanEdited).toBe(true);
    expect(edited?.status).toBe("Unclear");
    expect(state1.workingBrief.confirmedDeliverables).toHaveLength(0);
    expect(state1.workingBrief.metadata.hasHumanEdits).toBe(true);
    // Original analysis remains untouched
    expect(state0.originalAnalysis.brief.requirements[0].status).toBe("Confirmed");

    const state2 = restoreRequirementInState(state1, "c-1");
    const restored = state2.workingBrief.requirements.find((r) => r.id === "c-1");
    expect(restored?.origin).toBe("ai-verified");
    expect(restored?.humanEdited).toBe(false);
    expect(restored?.status).toBe("Confirmed");
    expect(state2.workingBrief.confirmedDeliverables).toHaveLength(1);
  });

  it("keeps human-added requirements pending (Missing), supports removal, and resets brief", () => {
    let state = initWorkingBriefState(makeAnalysis());
    state = addManualRequirementInState(state, {
      title: "SEO metadata",
      description: "Add OpenGraph tags.",
      category: "Feature",
    });

    const added = state.workingBrief.requirements.find(
      (r) => r.origin === "human-added"
    );
    expect(added).toBeDefined();
    expect(added?.status).toBe("Missing");
    expect(state.workingBrief.confirmedDeliverables).toHaveLength(1);

    state = toggleDeliverableCompletionInState(state, "deliv-1");
    expect(state.workingBrief.confirmedDeliverables[0].completed).toBe(true);

    state = updateBriefOverviewInState(state, {
      title: "Custom Title",
      summary: "Custom summary.",
      notes: "Team note",
    });
    expect(state.workingBrief.title).toBe("Custom Title");

    if (added) {
      state = removeManualRequirementInState(state, added.id);
    }
    expect(
      state.workingBrief.requirements.some((r) => r.origin === "human-added")
    ).toBe(false);

    const reset = resetWorkingBriefInState(state);
    expect(reset.workingBrief.title).toBe("Verified Project Brief");
    expect(reset.notes).toBe("");
    expect(reset.workingBrief.confirmedDeliverables[0].completed).toBe(false);
  });

  it("accepts and declines verified clarifications and updates readiness & blocker counts", () => {
    let state = initWorkingBriefState(makeAnalysis());
    const answer = "Our approved budget is INR 25,000.";
    const verification: ClarificationVerifySuccessResponse = {
      ok: true,
      requestId: "clr-1",
      questionId: "q-budget",
      requirementId: "m-budget",
      sourceDocument: {
        sourceId: "clarification-q-budget",
        questionId: "q-budget",
        requirementId: "m-budget",
        rawText: answer,
        submittedAt: "2026-12-31T08:05:00.000Z",
        characterCount: answer.length,
      },
      evidence: [
        {
          quotation: answer,
          sourceId: "clarification-q-budget",
          startOffset: 0,
          endOffset: answer.length,
          sourceType: "clarification_answer",
          linkedQuestionId: "q-budget",
        },
      ],
      verificationResult: "Supported",
      modality: "Explicit",
      resolvesDecision: true,
      hasConflict: false,
      proposedRequirement: {
        title: "Approved budget: INR 25,000",
        description: "Client confirmed an approved budget of INR 25,000.",
        category: "Budget",
        status: "Confirmed",
      },
      justification: "Explicitly stated in client clarification.",
      metadata: { model: "gemini-3.5-flash-lite", durationMs: 400 },
    };

    state = {
      ...state,
      clarificationAnswers: {
        ...state.clarificationAnswers,
        "q-budget": {
          ...state.clarificationAnswers["q-budget"],
          answerText: answer,
          verification,
          resolutionStatus: "proposed",
        },
      },
    };

    const declined = declineClarificationInState(state, "q-budget");
    expect(declined.readiness.missingCount).toBe(1);

    const accepted = acceptClarificationInState(state, "q-budget");
    expect(accepted.readiness.confirmedCount).toBe(2);
    expect(accepted.readiness.missingCount).toBe(0);
    expect(accepted.readiness.unresolvedBlockersCount).toBe(0);
    expect(accepted.readiness.readinessState).toBe("Needs clarification");
    expect(accepted.explainableReadiness.readinessStatus).toBe("Needs clarification");
    expect(accepted.workingBrief.clarificationSources).toHaveLength(1);
  });

  it("formats Markdown, JSON, deliverables, and questions cleanly without secrets", () => {
    const state = initWorkingBriefState(makeAnalysis());
    const md = formatBriefAsMarkdown(state);
    const json = formatBriefAsJson(state);
    const deliv = formatDeliverablesChecklist(state);
    const questions = formatQuestionsForClient(state);

    expect(md).toContain("# Verified Project Brief");
    expect(md).toContain("No online payments");
    expect(md).toContain("Human review is required");
    expect(md).not.toContain("GEMINI_API_KEY");
    expect(JSON.parse(json).brief.title).toBe("Verified Project Brief");
    expect(deliv).toContain("Restaurant website");
    expect(questions).toContain("[Blocking] What is the approved budget?");
    expect(sanitizeExportFilename("My Brief! (v1)", "md")).toBe(
      "my-brief-v1.md"
    );
  });
});
