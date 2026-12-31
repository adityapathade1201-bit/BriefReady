import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { WorkspaceShell } from "@/components/workspace/WorkspaceShell";
import type { VerifiedAnalyzeSuccessResponse } from "@/types/verification";

const SAMPLE_RAW =
  "Build a simple landing page. Deliver by Jan 10. Delivery must be Jan 20. No online payments.";

function buildMockResponse(
  overrides: Partial<VerifiedAnalyzeSuccessResponse> = {}
): VerifiedAnalyzeSuccessResponse {
  return {
    ok: true,
    requestId: "ana-ui-1",
    verificationStatus: "Verified",
    originalRequest: {
      id: "req-ui-1",
      sourceId: "client-request-1",
      rawText: SAMPLE_RAW,
      submittedAt: "2026-12-31T07:00:00.000Z",
      characterCount: SAMPLE_RAW.length,
    },
    brief: {
      title: "Verified Project Brief (Draft for Human Review)",
      summary: "Build a landing page. (1 confirmed, 2 unclear, 1 missing, 1 exclusion.)",
      originalRequest: {
        id: "req-ui-1",
        sourceId: "client-request-1",
        rawText: SAMPLE_RAW,
        submittedAt: "2026-12-31T07:00:00.000Z",
        characterCount: SAMPLE_RAW.length,
      },
      requirements: [
        {
          id: "c-1",
          title: "Landing page deliverable",
          description: "Deliver a landing page.",
          status: "Confirmed",
          category: "Deliverable",
          evidence: [
            {
              quotation: "landing page",
              sourceId: "client-request-1",
              startOffset: SAMPLE_RAW.indexOf("landing page"),
              endOffset:
                SAMPLE_RAW.indexOf("landing page") + "landing page".length,
            },
          ],
          verificationResult: "Supported",
          origin: "ai-verified",
          humanEdited: false,
        },
        {
          id: "c-2",
          title: "Scope of 'simple'",
          description: "Meaning of simple is undefined.",
          status: "Unclear",
          category: "Design",
          evidence: [
            {
              quotation: "simple",
              sourceId: "client-request-1",
              startOffset: SAMPLE_RAW.indexOf("simple"),
              endOffset: SAMPLE_RAW.indexOf("simple") + "simple".length,
            },
          ],
          verificationResult: "Ambiguous",
          origin: "ai-verified",
          humanEdited: false,
        },
        {
          id: "m-1",
          title: "Project budget",
          description: "To be confirmed — No budget provided.",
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
          id: "d-1",
          requirementId: "c-1",
          title: "Landing page deliverable",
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
              quotation: "No online payments.",
              sourceId: "client-request-1",
              startOffset: SAMPLE_RAW.indexOf("No online payments."),
              endOffset:
                SAMPLE_RAW.indexOf("No online payments.") +
                "No online payments.".length,
            },
          ],
          verificationResult: "Supported",
          origin: "ai-verified",
          humanEdited: false,
        },
      ],
      clarificationQuestions: [
        {
          id: "q-1",
          priority: "Blocking",
          question: "Which delivery date applies: Jan 10 or Jan 20?",
          rationale: "Conflicting deadlines.",
          relatedRequirementIds: ["c-2"],
        },
      ],
      metadata: {
        generatedAt: "2026-12-31T07:00:01.000Z",
        model: "gemini-3.5-flash-lite",
        hasHumanEdits: false,
      },
    },
    classifications: {
      confirmed: [
        {
          id: "c-1",
          title: "Landing page deliverable",
          description: "Deliver a landing page.",
          status: "Confirmed",
          category: "Deliverable",
          evidence: [
            {
              quotation: "landing page",
              sourceId: "client-request-1",
              startOffset: SAMPLE_RAW.indexOf("landing page"),
              endOffset:
                SAMPLE_RAW.indexOf("landing page") + "landing page".length,
            },
          ],
          verificationResult: "Supported",
          origin: "ai-verified",
          humanEdited: false,
        },
      ],
      unclear: [
        {
          id: "c-2",
          title: "Scope of 'simple'",
          description: "Meaning of simple is undefined.",
          status: "Unclear",
          category: "Design",
          evidence: [
            {
              quotation: "simple",
              sourceId: "client-request-1",
              startOffset: SAMPLE_RAW.indexOf("simple"),
              endOffset: SAMPLE_RAW.indexOf("simple") + "simple".length,
            },
          ],
          verificationResult: "Ambiguous",
          origin: "ai-verified",
          humanEdited: false,
        },
      ],
      missing: [
        {
          id: "m-1",
          title: "Project budget",
          description: "To be confirmed — No budget provided.",
          status: "Missing",
          category: "Budget",
          evidence: [],
          verificationResult: "Not applicable",
          origin: "ai-verified",
          humanEdited: false,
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
              quotation: "No online payments.",
              sourceId: "client-request-1",
              startOffset: SAMPLE_RAW.indexOf("No online payments."),
              endOffset:
                SAMPLE_RAW.indexOf("No online payments.") +
                "No online payments.".length,
            },
          ],
          verificationResult: "Supported",
          origin: "ai-verified",
          humanEdited: false,
        },
      ],
      unsupported: [],
    },
    conflicts: [
      {
        id: "conflict-deadline",
        category: "Deadline",
        description: "Conflicting delivery dates detected.",
        quotations: ["Deliver by Jan 10.", "Delivery must be Jan 20."],
        requirementIds: ["c-2"],
      },
    ],
    readiness: {
      readinessState: "Needs clarification",
      confirmedCount: 1,
      unclearCount: 1,
      missingCount: 1,
      unsupportedCount: 0,
      unresolvedBlockersCount: 1,
      detectedConflictsCount: 1,
      exclusionsCount: 1,
    },
    metadata: {
      requestId: "ana-ui-1",
      provider: "gemini",
      model: "gemini-3.5-flash-lite",
      extractionDurationMs: 1200,
      verificationDurationMs: 800,
      totalDurationMs: 2000,
      extractionAttempts: 1,
      verificationAttempts: 1,
      verifiedAt: "2026-12-31T07:00:01.000Z",
    },
    ...overrides,
  };
}

describe("WorkspaceShell interactive flows", () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  it("loads fictional example without auto-submitting and clears with confirmation", () => {
    const fetchSpy = vi.spyOn(globalThis, "fetch");
    render(<WorkspaceShell maxInputCharacters={10000} />);

    fireEvent.click(screen.getByRole("button", { name: /Load Example/i }));

    const textarea = screen.getByLabelText(
      /Client project request text/i
    ) as HTMLTextAreaElement;
    expect(textarea.value).toContain("restaurant website");
    expect(fetchSpy).not.toHaveBeenCalled();

    fireEvent.click(screen.getByRole("button", { name: /Clear request/i }));
    expect(
      screen.getByText(/Clear the current request and any verification results/i)
    ).toBeInTheDocument();

    fireEvent.click(screen.getByRole("button", { name: /Confirm Clear/i }));
    expect(textarea.value).toBe("");
  });

  it("renders verified requirements, filters, evidence highlights, missing evidence, and conflicts", async () => {
    vi.spyOn(globalThis, "fetch").mockResolvedValueOnce(
      new Response(JSON.stringify(buildMockResponse()), {
        status: 200,
        headers: { "Content-Type": "application/json" },
      })
    );

    render(<WorkspaceShell maxInputCharacters={10000} />);
    const textarea = screen.getByLabelText(/Client project request text/i);
    fireEvent.change(textarea, { target: { value: SAMPLE_RAW } });

    fireEvent.click(
      screen.getByRole("button", { name: /Analyze & Verify Request/i })
    );

    await waitFor(() => {
      expect(screen.getByText(/Detected Contradictions \(1\)/i)).toBeInTheDocument();
    });

    // Evidence inspector highlights the first confirmed item ("landing page")
    const marks = document.querySelectorAll("mark");
    expect(marks).toHaveLength(1);
    expect(marks[0].textContent).toBe("landing page");

    // Filter to Missing and inspect missing evidence state
    fireEvent.click(screen.getByRole("button", { name: /Missing \(1\)/i }));
    expect(screen.getByText("Project budget")).toBeInTheDocument();

    fireEvent.click(screen.getByRole("button", { name: /Inspect Evidence/i }));
    expect(
      screen.getByText(/No supporting source quotation exists in the original client request/i)
    ).toBeInTheDocument();

    // Open Request Input Editor and edit text -> clears stale results
    fireEvent.click(
      screen.getByRole("button", { name: /New \/ Edit Request/i })
    );
    fireEvent.change(screen.getByLabelText(/Client project request text/i), {
      target: { value: `${SAMPLE_RAW} Extra.` },
    });
    expect(
      screen.getByText(/Previous Results Cleared for Accuracy/i)
    ).toBeInTheDocument();
  });

  it("preserves input and supports retry on API failure, and renders VerificationIncomplete safely", async () => {
    const fetchMock = vi
      .spyOn(globalThis, "fetch")
      .mockResolvedValueOnce(
        new Response(
          JSON.stringify({
            ok: false,
            requestId: "ana-err",
            error: {
              code: "AI_RATE_LIMITED",
              message: "Rate limit reached. Please retry.",
              retryable: true,
            },
          }),
          { status: 429, headers: { "Content-Type": "application/json" } }
        )
      )
      .mockResolvedValueOnce(
        new Response(
          JSON.stringify(
            buildMockResponse({
              verificationStatus: "VerificationIncomplete",
              readiness: {
                readinessState: "Verification incomplete",
                confirmedCount: 0,
                unclearCount: 0,
                missingCount: 1,
                unsupportedCount: 0,
                unresolvedBlockersCount: 0,
                detectedConflictsCount: 0,
                exclusionsCount: 0,
              },
            })
          ),
          { status: 200, headers: { "Content-Type": "application/json" } }
        )
      );

    render(<WorkspaceShell maxInputCharacters={10000} />);
    const textarea = screen.getByLabelText(
      /Client project request text/i
    ) as HTMLTextAreaElement;
    fireEvent.change(textarea, { target: { value: SAMPLE_RAW } });

    fireEvent.click(
      screen.getByRole("button", { name: /Analyze & Verify Request/i })
    );

    await waitFor(() => {
      expect(
        screen.getByText(/Rate limit reached\. Please retry\./i)
      ).toBeInTheDocument();
    });
    expect(textarea.value).toBe(SAMPLE_RAW);

    fireEvent.click(screen.getByRole("button", { name: /Retry Analysis/i }));

    await waitFor(() => {
      expect(
        screen.getByText(/Semantic Verification Incomplete/i)
      ).toBeInTheDocument();
    });
    expect(fetchMock).toHaveBeenCalledTimes(2);
  });

  it("supports editing requirements, adding manual items, clarifying answers, and clipboard fallback", async () => {
    const clarifyAnswer = "Our approved budget is INR 25,000.";
    vi.spyOn(globalThis, "fetch")
      .mockResolvedValueOnce(
        new Response(JSON.stringify(buildMockResponse()), {
          status: 200,
          headers: { "Content-Type": "application/json" },
        })
      )
      .mockResolvedValueOnce(
        new Response(
          JSON.stringify({
            ok: true,
            requestId: "clr-ui-1",
            questionId: "q-1",
            requirementId: "m-1",
            sourceDocument: {
              sourceId: "clarification-q-1",
              questionId: "q-1",
              requirementId: "m-1",
              rawText: clarifyAnswer,
              submittedAt: "2026-12-31T08:10:00.000Z",
              characterCount: clarifyAnswer.length,
            },
            evidence: [
              {
                quotation: clarifyAnswer,
                sourceId: "clarification-q-1",
                startOffset: 0,
                endOffset: clarifyAnswer.length,
                sourceType: "clarification_answer",
                linkedQuestionId: "q-1",
              },
            ],
            verificationResult: "Supported",
            modality: "Explicit",
            resolvesDecision: true,
            hasConflict: false,
            proposedRequirement: {
              title: "Approved budget: INR 25,000",
              description: "Client confirmed budget is INR 25,000.",
              category: "Budget",
              status: "Confirmed",
            },
            justification: "Explicitly confirmed.",
            metadata: { model: "gemini-3.5-flash-lite", durationMs: 300 },
          }),
          { status: 200, headers: { "Content-Type": "application/json" } }
        )
      );

    render(<WorkspaceShell maxInputCharacters={10000} />);
    fireEvent.change(screen.getByLabelText(/Client project request text/i), {
      target: { value: SAMPLE_RAW },
    });
    fireEvent.click(
      screen.getByRole("button", { name: /Analyze & Verify Request/i })
    );

    await waitFor(() => {
      expect(
        screen.getByRole("tab", { name: /Editable Brief/i })
      ).toBeInTheDocument();
    });

    const editButtons = screen.getAllByRole("button", { name: /^Edit$/i });
    fireEvent.click(editButtons[0]);
    fireEvent.change(screen.getByLabelText(/Edit Title/i), {
      target: { value: "Edited landing page" },
    });
    fireEvent.click(screen.getByRole("button", { name: /Save Edit/i }));
    expect(screen.getAllByText("Human-Edited").length).toBeGreaterThan(0);

    fireEvent.click(screen.getByRole("button", { name: /Add Requirement/i }));
    fireEvent.change(screen.getByLabelText(/Requirement Title/i), {
      target: { value: "Manual security review" },
    });
    fireEvent.change(screen.getByLabelText(/Description/i), {
      target: { value: "Perform OWASP check." },
    });
    fireEvent.click(
      screen.getByRole("button", { name: /Save Manual Requirement/i })
    );
    expect(screen.getByText("Manual security review")).toBeInTheDocument();

    fireEvent.change(screen.getByLabelText(/Client Clarification Answer/i), {
      target: { value: clarifyAnswer },
    });
    fireEvent.click(screen.getByRole("button", { name: /Verify Answer/i }));
    await waitFor(() => {
      expect(screen.getByText(/Proposed Update: Confirmed/i)).toBeInTheDocument();
    });
    fireEvent.click(screen.getByRole("button", { name: /Accept Update/i }));
    expect(
      screen.getAllByText(/Approved budget: INR 25,000/i).length
    ).toBeGreaterThan(0);

    // Switch to Editable Brief tab for copy & print actions
    fireEvent.click(screen.getByRole("tab", { name: /Editable Brief/i }));

    Object.defineProperty(navigator, "clipboard", {
      value: undefined,
      configurable: true,
    });
    fireEvent.click(screen.getByRole("button", { name: /Copy Brief/i }));
    await waitFor(() => {
      expect(
        screen.getByLabelText(/Manual copy fallback text/i)
      ).toBeInTheDocument();
    });

    // Open Print / Save as PDF preview and test Escape-to-close
    fireEvent.click(
      screen.getByRole("button", { name: /Print \/ Save as PDF/i })
    );
    expect(
      screen.getByRole("dialog", { name: /Printable Project Brief Preview/i })
    ).toBeInTheDocument();
    fireEvent.keyDown(window, { key: "Escape" });
    expect(
      screen.queryByRole("dialog", { name: /Printable Project Brief Preview/i })
    ).not.toBeInTheDocument();
  });

  it("loads an offline demo snapshot without calling fetch", () => {
    const fetchSpy = vi.spyOn(globalThis, "fetch");
    render(<WorkspaceShell maxInputCharacters={10000} />);

    fireEvent.click(
      screen.getByRole("button", { name: /View Offline Demo/i })
    );

    expect(fetchSpy).not.toHaveBeenCalled();
    expect(
      screen.getByText(/Precomputed Demo Snapshot \(Offline — Not Live Gemini Output\)/i)
    ).toBeInTheDocument();

    fireEvent.click(screen.getByRole("tab", { name: /Before & After/i }));
    expect(
      screen.getByText(/Before & After Brief Comparison/i)
    ).toBeInTheDocument();
  });
});
