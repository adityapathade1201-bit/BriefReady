import type { ExtractedRequirement, OriginalProjectRequest } from "@/types/brief";
import type { VerifiedAnalyzeSuccessResponse } from "@/types/verification";

export interface DemoScenario {
  id: string;
  label: string;
  subtitle: string;
  rawText: string;
  offlineSnapshot: VerifiedAnalyzeSuccessResponse;
}

function makeEv(
  rawText: string,
  quotation: string,
  sourceId = "client-request-1"
) {
  const startOffset = rawText.indexOf(quotation);
  if (startOffset === -1) {
    throw new Error(`Demo scenario quote not found: ${quotation}`);
  }
  return {
    quotation,
    sourceId,
    startOffset,
    endOffset: startOffset + quotation.length,
    sourceType: "original_request" as const,
  };
}

function buildScenarioSnapshot(
  id: string,
  rawText: string,
  summary: string,
  confirmed: ExtractedRequirement[],
  unclear: ExtractedRequirement[],
  missing: ExtractedRequirement[],
  exclusions: ExtractedRequirement[],
  questions: VerifiedAnalyzeSuccessResponse["brief"]["clarificationQuestions"]
): VerifiedAnalyzeSuccessResponse {
  const originalRequest: OriginalProjectRequest = {
    id: `demo-req-${id}`,
    sourceId: "client-request-1",
    rawText,
    submittedAt: "2026-12-31T00:00:00.000Z",
    characterCount: rawText.length,
  };

  const confirmedDeliverables = confirmed
    .filter((r) => r.category === "Deliverable" || r.category === "Feature")
    .map((r, idx) => ({
      id: `deliv-${idx + 1}`,
      requirementId: r.id,
      title: r.title,
      category: r.category,
      completed: false,
    }));

  const blockersCount = questions.filter((q) => q.priority === "Blocking").length;

  return {
    ok: true,
    requestId: `demo-snapshot-${id}`,
    verificationStatus: "Verified",
    originalRequest,
    brief: {
      title: "Verified Project Brief (Demo Snapshot)",
      summary,
      originalRequest,
      requirements: [...confirmed, ...unclear, ...missing],
      confirmedDeliverables,
      exclusions,
      clarificationQuestions: questions,
      metadata: {
        generatedAt: "2026-12-31T00:00:00.000Z",
        model: "precomputed-demo-snapshot",
        hasHumanEdits: false,
      },
    },
    classifications: {
      confirmed,
      unclear,
      missing,
      exclusions,
      unsupported: [],
    },
    conflicts: [],
    readiness: {
      readinessState: "Needs clarification",
      confirmedCount: confirmed.length,
      unclearCount: unclear.length,
      missingCount: missing.length,
      unsupportedCount: 0,
      unresolvedBlockersCount: blockersCount,
      detectedConflictsCount: 0,
      exclusionsCount: exclusions.length,
    },
    metadata: {
      requestId: `demo-snapshot-${id}`,
      provider: "offline-demo",
      model: "precomputed-demo-snapshot",
      extractionDurationMs: 0,
      verificationDurationMs: 0,
      totalDurationMs: 0,
      extractionAttempts: 1,
      verificationAttempts: 1,
      verifiedAt: "2026-12-31T00:00:00.000Z",
    },
  };
}

const RAW_A =
  "Build a modern restaurant website with online table booking, menu display, and contact details. We need it soon and want to keep costs low. We do not need online payments.";

const RAW_B =
  "Create an e-commerce web application with a product catalogue, search filters, and shopping cart. We might add Stripe or Razorpay payments later, but do not build user accounts in v1.";

const RAW_C =
  "Build a college event management platform with student registration, organizer roles, and email announcements by March 15. Venue capacity rules and admin approval flow are not decided yet.";

export const DEMO_SCENARIOS: readonly DemoScenario[] = [
  {
    id: "restaurant",
    label: "Scenario A: Restaurant Website",
    subtitle: "Explicit features, subjective design, vague timeline/budget, exclusion",
    rawText: RAW_A,
    offlineSnapshot: buildScenarioSnapshot(
      "restaurant",
      RAW_A,
      "Build a restaurant website with online table booking, menu display, and contact details.",
      [
        {
          id: "dem-a-1",
          title: "Restaurant website deliverable",
          description: "Build a restaurant website.",
          status: "Confirmed",
          category: "Deliverable",
          evidence: [makeEv(RAW_A, "restaurant website")],
          verificationResult: "Supported",
          origin: "ai-verified",
          humanEdited: false,
        },
        {
          id: "dem-a-2",
          title: "Online table booking",
          description: "Support online table booking.",
          status: "Confirmed",
          category: "Feature",
          evidence: [makeEv(RAW_A, "online table booking")],
          verificationResult: "Supported",
          origin: "ai-verified",
          humanEdited: false,
        },
        {
          id: "dem-a-3",
          title: "Menu display and contact details",
          description: "Display restaurant menu and contact details.",
          status: "Confirmed",
          category: "Feature",
          evidence: [makeEv(RAW_A, "menu display, and contact details")],
          verificationResult: "Supported",
          origin: "ai-verified",
          humanEdited: false,
        },
      ],
      [
        {
          id: "dem-a-4",
          title: "Modern visual design",
          description: "Visual style ('modern') is subjective.",
          status: "Unclear",
          category: "Design",
          evidence: [makeEv(RAW_A, "modern")],
          verificationResult: "Ambiguous",
          origin: "ai-verified",
          humanEdited: false,
        },
        {
          id: "dem-a-5",
          title: "Delivery timeline ('soon')",
          description: "Target launch date ('soon') is not defined.",
          status: "Unclear",
          category: "Deadline",
          evidence: [makeEv(RAW_A, "We need it soon")],
          verificationResult: "Ambiguous",
          origin: "ai-verified",
          humanEdited: false,
        },
        {
          id: "dem-a-6",
          title: "Budget limit ('keep costs low')",
          description: "Exact budget ceiling is unspecified.",
          status: "Unclear",
          category: "Budget",
          evidence: [makeEv(RAW_A, "keep costs low")],
          verificationResult: "Ambiguous",
          origin: "ai-verified",
          humanEdited: false,
        },
      ],
      [
        {
          id: "dem-a-7",
          title: "Hosting and domain ownership",
          description: "To be confirmed — No hosting or domain details stated.",
          status: "Missing",
          category: "Constraint",
          evidence: [],
          verificationResult: "Not applicable",
          origin: "ai-verified",
          humanEdited: false,
        },
      ],
      [
        {
          id: "dem-a-ex",
          title: "No online payments",
          description: "Online payments are explicitly excluded.",
          status: "Confirmed",
          category: "Exclusion",
          evidence: [makeEv(RAW_A, "We do not need online payments.")],
          verificationResult: "Supported",
          origin: "ai-verified",
          humanEdited: false,
        },
      ],
      [
        {
          id: "q-dem-a-1",
          priority: "Blocking",
          question: "What is the exact target launch date instead of 'soon'?",
          rationale: "Timeline is ambiguous.",
          relatedRequirementIds: ["dem-a-5"],
        },
        {
          id: "q-dem-a-2",
          priority: "Blocking",
          question: "What is the approved budget range for this project?",
          rationale: "'Keep costs low' does not define a budget.",
          relatedRequirementIds: ["dem-a-6"],
        },
        {
          id: "q-dem-a-3",
          priority: "Refinement",
          question: "Can you share 2–3 reference websites for the 'modern' design?",
          rationale: "Design direction is subjective.",
          relatedRequirementIds: ["dem-a-4"],
        },
      ]
    ),
  },
  {
    id: "ecommerce",
    label: "Scenario B: E-commerce App",
    subtitle: "Catalogue & cart, optional payments, excluded user accounts",
    rawText: RAW_B,
    offlineSnapshot: buildScenarioSnapshot(
      "ecommerce",
      RAW_B,
      "Create an e-commerce web application with product catalogue, search filters, and shopping cart.",
      [
        {
          id: "dem-b-1",
          title: "E-commerce web application",
          description: "Build an e-commerce web application.",
          status: "Confirmed",
          category: "Deliverable",
          evidence: [makeEv(RAW_B, "e-commerce web application")],
          verificationResult: "Supported",
          origin: "ai-verified",
          humanEdited: false,
        },
        {
          id: "dem-b-2",
          title: "Product catalogue, search filters, and cart",
          description: "Include product catalogue, search filters, and shopping cart.",
          status: "Confirmed",
          category: "Feature",
          evidence: [makeEv(RAW_B, "product catalogue, search filters, and shopping cart")],
          verificationResult: "Supported",
          origin: "ai-verified",
          humanEdited: false,
        },
      ],
      [
        {
          id: "dem-b-3",
          title: "Optional Stripe or Razorpay payments",
          description: "Conditional future payment integration ('might add ... later').",
          status: "Unclear",
          category: "Feature",
          evidence: [makeEv(RAW_B, "We might add Stripe or Razorpay payments later")],
          verificationResult: "Ambiguous",
          origin: "ai-verified",
          humanEdited: false,
        },
      ],
      [
        {
          id: "dem-b-4",
          title: "Project budget",
          description: "To be confirmed — No budget specified.",
          status: "Missing",
          category: "Budget",
          evidence: [],
          verificationResult: "Not applicable",
          origin: "ai-verified",
          humanEdited: false,
        },
        {
          id: "dem-b-5",
          title: "Target launch deadline",
          description: "To be confirmed — No deadline specified.",
          status: "Missing",
          category: "Deadline",
          evidence: [],
          verificationResult: "Not applicable",
          origin: "ai-verified",
          humanEdited: false,
        },
      ],
      [
        {
          id: "dem-b-ex",
          title: "No user accounts in v1",
          description: "User accounts are excluded from v1.",
          status: "Confirmed",
          category: "Exclusion",
          evidence: [makeEv(RAW_B, "do not build user accounts in v1.")],
          verificationResult: "Supported",
          origin: "ai-verified",
          humanEdited: false,
        },
      ],
      [
        {
          id: "q-dem-b-1",
          priority: "Blocking",
          question: "What is the approved budget and target launch date for v1?",
          rationale: "Budget and deadline are missing.",
          relatedRequirementIds: ["dem-b-4"],
        },
        {
          id: "q-dem-b-2",
          priority: "Important",
          question: "Should Stripe/Razorpay be deferred out of v1 scope entirely?",
          rationale: "Payment integration is stated as optional.",
          relatedRequirementIds: ["dem-b-3"],
        },
      ]
    ),
  },
  {
    id: "college-events",
    label: "Scenario C: College Event Platform",
    subtitle: "Roles, registration, March 15 deadline, missing capacity & approval flow",
    rawText: RAW_C,
    offlineSnapshot: buildScenarioSnapshot(
      "college-events",
      RAW_C,
      "Build a college event management platform with student registration, organizer roles, and email announcements by March 15.",
      [
        {
          id: "dem-c-1",
          title: "College event management platform",
          description: "Build a college event management platform.",
          status: "Confirmed",
          category: "Deliverable",
          evidence: [makeEv(RAW_C, "college event management platform")],
          verificationResult: "Supported",
          origin: "ai-verified",
          humanEdited: false,
        },
        {
          id: "dem-c-2",
          title: "Student registration, organizer roles, and email announcements",
          description: "Support student registration, organizer roles, and email announcements.",
          status: "Confirmed",
          category: "Feature",
          evidence: [makeEv(RAW_C, "student registration, organizer roles, and email announcements")],
          verificationResult: "Supported",
          origin: "ai-verified",
          humanEdited: false,
        },
        {
          id: "dem-c-3",
          title: "March 15 deadline",
          description: "Deliver by March 15.",
          status: "Confirmed",
          category: "Deadline",
          evidence: [makeEv(RAW_C, "by March 15")],
          verificationResult: "Supported",
          origin: "ai-verified",
          humanEdited: false,
        },
      ],
      [
        {
          id: "dem-c-4",
          title: "Venue capacity rules and admin approval flow",
          description: "Explicitly noted as undecided.",
          status: "Unclear",
          category: "Feature",
          evidence: [makeEv(RAW_C, "Venue capacity rules and admin approval flow are not decided yet.")],
          verificationResult: "Ambiguous",
          origin: "ai-verified",
          humanEdited: false,
        },
      ],
      [
        {
          id: "dem-c-5",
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
      [],
      [
        {
          id: "q-dem-c-1",
          priority: "Blocking",
          question: "What are the venue capacity rules and admin approval steps?",
          rationale: "Marked as undecided in the request.",
          relatedRequirementIds: ["dem-c-4"],
        },
        {
          id: "q-dem-c-2",
          priority: "Blocking",
          question: "What is the approved budget for this platform?",
          rationale: "Budget is missing.",
          relatedRequirementIds: ["dem-c-5"],
        },
      ]
    ),
  },
];
