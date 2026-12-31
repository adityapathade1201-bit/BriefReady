import { expect, test } from "@playwright/test";

const MOCK_RAW =
  "Build a restaurant website with online booking. It must work on mobile, look modern, and be ready ASAP. No online payments for now. We might add a loyalty app later if the budget allows.";

const MOCK_ANALYZE_RESPONSE = {
  ok: true,
  requestId: "ana-e2e-1",
  verificationStatus: "Verified",
  originalRequest: {
    id: "req-e2e-1",
    sourceId: "client-request-1",
    rawText: MOCK_RAW,
    submittedAt: "2026-12-31T07:00:00.000Z",
    characterCount: MOCK_RAW.length,
  },
  brief: {
    title: "Verified Project Brief (Draft for Human Review)",
    summary:
      "Build a restaurant website with online booking. (2 confirmed requirement(s), 2 unclear, 1 missing, 1 exclusion(s).)",
    originalRequest: {
      id: "req-e2e-1",
      sourceId: "client-request-1",
      rawText: MOCK_RAW,
      submittedAt: "2026-12-31T07:00:00.000Z",
      characterCount: MOCK_RAW.length,
    },
    requirements: [
      {
        id: "c-1",
        title: "Restaurant website",
        description: "Deliver a restaurant website.",
        status: "Confirmed",
        category: "Deliverable",
        evidence: [
          {
            quotation: "restaurant website",
            sourceId: "client-request-1",
            startOffset: MOCK_RAW.indexOf("restaurant website"),
            endOffset:
              MOCK_RAW.indexOf("restaurant website") +
              "restaurant website".length,
          },
        ],
        verificationResult: "Supported",
        origin: "ai-verified",
        humanEdited: false,
      },
      {
        id: "c-2",
        title: "Modern appearance",
        description: "Meaning of 'modern' is subjective.",
        status: "Unclear",
        category: "Design",
        evidence: [
          {
            quotation: "look modern",
            sourceId: "client-request-1",
            startOffset: MOCK_RAW.indexOf("look modern"),
            endOffset: MOCK_RAW.indexOf("look modern") + "look modern".length,
          },
        ],
        verificationResult: "Ambiguous",
        origin: "ai-verified",
        humanEdited: false,
      },
      {
        id: "m-1",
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
        id: "d-1",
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
        description: "Online payments are excluded for now.",
        status: "Confirmed",
        category: "Exclusion",
        evidence: [
          {
            quotation: "No online payments for now.",
            sourceId: "client-request-1",
            startOffset: MOCK_RAW.indexOf("No online payments for now."),
            endOffset:
              MOCK_RAW.indexOf("No online payments for now.") +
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
        id: "q-1",
        priority: "Blocking",
        question: "What is the allocated budget for this project?",
        rationale: "Budget is missing.",
        relatedRequirementIds: ["m-1"],
      },
      {
        id: "q-2",
        priority: "Refinement",
        question: "Please share visual references for 'modern'.",
        rationale: "Subjective design modifier.",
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
        title: "Restaurant website",
        description: "Deliver a restaurant website.",
        status: "Confirmed",
        category: "Deliverable",
        evidence: [
          {
            quotation: "restaurant website",
            sourceId: "client-request-1",
            startOffset: MOCK_RAW.indexOf("restaurant website"),
            endOffset:
              MOCK_RAW.indexOf("restaurant website") +
              "restaurant website".length,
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
        title: "Modern appearance",
        description: "Meaning of 'modern' is subjective.",
        status: "Unclear",
        category: "Design",
        evidence: [
          {
            quotation: "look modern",
            sourceId: "client-request-1",
            startOffset: MOCK_RAW.indexOf("look modern"),
            endOffset: MOCK_RAW.indexOf("look modern") + "look modern".length,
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
        description: "To be confirmed — No budget specified.",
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
        description: "Online payments are excluded for now.",
        status: "Confirmed",
        category: "Exclusion",
        evidence: [
          {
            quotation: "No online payments for now.",
            sourceId: "client-request-1",
            startOffset: MOCK_RAW.indexOf("No online payments for now."),
            endOffset:
              MOCK_RAW.indexOf("No online payments for now.") +
              "No online payments for now.".length,
          },
        ],
        verificationResult: "Supported",
        origin: "ai-verified",
        humanEdited: false,
      },
    ],
    unsupported: [],
  },
  conflicts: [],
  readiness: {
    readinessState: "Needs clarification",
    confirmedCount: 1,
    unclearCount: 1,
    missingCount: 1,
    unsupportedCount: 0,
    unresolvedBlockersCount: 1,
    detectedConflictsCount: 0,
    exclusionsCount: 1,
  },
  metadata: {
    requestId: "ana-e2e-1",
    provider: "gemini",
    model: "gemini-3.5-flash-lite",
    extractionDurationMs: 900,
    verificationDurationMs: 600,
    totalDurationMs: 1500,
    extractionAttempts: 1,
    verificationAttempts: 1,
    verifiedAt: "2026-12-31T07:00:01.000Z",
  },
};

test.describe("BriefReady Phase 3 E2E Suite", () => {
  test("landing page renders and navigates to workspace", async ({ page }) => {
    await page.goto("/");

    await expect(
      page.getByRole("heading", {
        name: /Turn vague requests into clear, actionable project briefs\./i,
      })
    ).toBeVisible();

    await page.getByRole("link", { name: /Create a brief/i }).click();
    await expect(page).toHaveURL(/\/workspace$/);

    await expect(
      page.getByRole("heading", { name: /Client Project Request/i })
    ).toBeVisible();
    await expect(
      page.getByRole("heading", { name: /No Verified Brief Yet/i })
    ).toBeVisible();
  });

  test("health endpoint returns 200 ok without exposing secrets", async ({
    request,
  }) => {
    const response = await request.get("/api/health");
    expect(response.status()).toBe(200);

    const json = await response.json();
    expect(json.status).toBe("ok");
    expect(json.service).toBe("briefready");
    expect(json.config).toHaveProperty("maxInputCharacters");
    expect(JSON.stringify(json)).not.toContain("GEMINI_API_KEY");
  });

  test("interactive workspace flow: load example, analyze, filter, and inspect highlighted evidence", async ({
    page,
  }) => {
    await page.route("**/api/analyze", async (route) => {
      await route.fulfill({
        status: 200,
        contentType: "application/json",
        body: JSON.stringify(MOCK_ANALYZE_RESPONSE),
      });
    });

    await page.goto("/workspace");

    await page.getByRole("button", { name: /Load Example/i }).click();
    await page
      .getByRole("button", { name: /Analyze & Verify Request/i })
      .click();

    await expect(
      page.getByRole("heading", { name: /Requirement Review/i })
    ).toBeVisible();

    // Evidence highlight for first confirmed item
    await expect(page.locator("mark")).toHaveText("restaurant website");

    // Filter to Unclear and inspect evidence
    await page.getByRole("button", { name: /Unclear \(1\)/i }).click();
    await page.getByRole("button", { name: /Inspect Evidence/i }).click();
    await expect(page.locator("mark")).toHaveText("look modern");

    await page.getByRole("tab", { name: /Editable Brief/i }).click();
    await expect(
      page.getByRole("heading", { name: /Editable Project Brief/i })
    ).toBeVisible();
  });

  test("Phase 4 editor & clarification loop works on desktop and mobile", async ({
    page,
  }) => {
    const clarifyAnswer = "Our approved budget is INR 25,000.";
    await page.route("**/api/analyze", async (route) => {
      await route.fulfill({
        status: 200,
        contentType: "application/json",
        body: JSON.stringify(MOCK_ANALYZE_RESPONSE),
      });
    });
    await page.route("**/api/clarify", async (route) => {
      await route.fulfill({
        status: 200,
        contentType: "application/json",
        body: JSON.stringify({
          ok: true,
          requestId: "clr-e2e-1",
          questionId: "q-1",
          requirementId: "m-1",
          sourceDocument: {
            sourceId: "clarification-q-1",
            questionId: "q-1",
            requirementId: "m-1",
            rawText: clarifyAnswer,
            submittedAt: "2026-12-31T08:15:00.000Z",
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
          justification: "Explicitly stated.",
          metadata: { model: "gemini-3.5-flash-lite", durationMs: 250 },
        }),
      });
    });

    await page.goto("/workspace");
    await page.getByRole("button", { name: /Load Example/i }).click();
    await page
      .getByRole("button", { name: /Analyze & Verify Request/i })
      .click();

    await expect(
      page.getByRole("tab", { name: /Editable Brief/i })
    ).toBeVisible();

    // Clarify first question
    await page
      .getByLabel(/Client Clarification Answer/i)
      .first()
      .fill(clarifyAnswer);
    await page.getByRole("button", { name: /Verify Answer/i }).first().click();
    await expect(
      page.getByText(/Proposed Update: Confirmed/i)
    ).toBeVisible();
    await page.getByRole("button", { name: /Accept Update/i }).click();
    await expect(
      page.getByText(/Approved budget: INR 25,000/i).first()
    ).toBeVisible();

    // Mobile usability check with editor open
    await page.setViewportSize({ width: 375, height: 812 });
    const mobileOverflow = await page.evaluate(
      () =>
        document.documentElement.scrollWidth >
        document.documentElement.clientWidth
    );
    expect(mobileOverflow).toBe(false);
  });

  test("Phase 6 offline demo, readiness dashboard, comparison, version history, and printable brief", async ({
    page,
  }) => {
    await page.goto("/workspace");

    await page.getByRole("button", { name: /View Offline Demo/i }).click();

    await expect(
      page.getByText(/Precomputed Demo Snapshot/i)
    ).toBeVisible();

    await page.getByRole("tab", { name: /Readiness Breakdown/i }).click();
    await expect(
      page.getByRole("heading", { name: /Explainable Project Readiness/i })
    ).toBeVisible();

    await page.getByRole("tab", { name: /Before & After/i }).click();
    await expect(
      page.getByText(/Before & After Brief Comparison/i)
    ).toBeVisible();

    await page.getByRole("tab", { name: /Version History/i }).click();
    await page.getByRole("button", { name: /Save Revision/i }).click();
    await expect(
      page.getByText(/Session Version History \(2\)/i)
    ).toBeVisible();

    await page.getByRole("button", { name: /Export \/ Print/i }).click();
    await expect(
      page.getByRole("dialog", { name: /Printable Project Brief Preview/i })
    ).toBeVisible();
    await page.keyboard.press("Escape");
    await expect(
      page.getByRole("dialog", { name: /Printable Project Brief Preview/i })
    ).not.toBeVisible();
  });

  test("responsive across 320px, 375px, 430px, 768px, 1024px, 1280px, 1440px, and 1920px", async ({
    page,
  }) => {
    const viewports = [
      { width: 320, height: 640 },
      { width: 375, height: 812 },
      { width: 430, height: 932 },
      { width: 768, height: 1024 },
      { width: 1024, height: 768 },
      { width: 1280, height: 800 },
      { width: 1440, height: 900 },
      { width: 1920, height: 1080 },
    ];

    for (const vp of viewports) {
      await page.setViewportSize(vp);

      await page.goto("/");
      const homeOverflow = await page.evaluate(
        () =>
          document.documentElement.scrollWidth >
          document.documentElement.clientWidth
      );
      expect(homeOverflow).toBe(false);

      await page.goto("/workspace");
      const wsOverflow = await page.evaluate(
        () =>
          document.documentElement.scrollWidth >
          document.documentElement.clientWidth
      );
      expect(wsOverflow).toBe(false);
    }
  });
});
