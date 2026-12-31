import { describe, expect, it } from "vitest";
import { assembleVerifiedBrief } from "@/lib/brief/assemble-brief";
import { classifyRequirements } from "@/lib/brief/classify-requirements";
import { verifyCandidateQuotations } from "@/lib/evidence/source-checks";
import type { OriginalProjectRequest } from "@/types/brief";
import type { SemanticVerificationDecision } from "@/types/verification";

function makeRequest(rawText: string): OriginalProjectRequest {
  return Object.freeze({
    id: "req-cls-1",
    sourceId: "client-request-1",
    rawText,
    submittedAt: "2026-12-31T06:00:00.000Z",
    characterCount: rawText.length,
  });
}

describe("Classification, conflict detection, deduplication, and brief assembly", () => {
  it("enforces Confirmed, Unclear (Ambiguous/Optional/Conditional), Missing, Unsupported, and Exclusion rules", () => {
    const raw =
      "Build a restaurant website with online booking. No online payments for now. We might add a mobile app later if budget allows. Make it look modern.";
    const req = makeRequest(raw);

    const candidates = verifyCandidateQuotations(req, [
      {
        tempId: "c-site",
        title: "Restaurant website",
        summary: "Deliver a restaurant website.",
        category: "Deliverable",
        modality: "Explicit",
        sourceQuotations: ["Build a restaurant website"],
        rationale: "Explicit deliverable.",
      },
      {
        tempId: "c-excl",
        title: "No online payments",
        summary: "Exclude online payments.",
        category: "Exclusion",
        modality: "Excluded",
        sourceQuotations: ["No online payments for now."],
        rationale: "Explicit exclusion.",
      },
      {
        tempId: "c-opt",
        title: "Mobile app",
        summary: "Optional mobile app if budget allows.",
        category: "Deliverable",
        modality: "Optional",
        sourceQuotations: ["might add a mobile app later if budget allows"],
        rationale: "Optional.",
      },
      {
        tempId: "c-amb",
        title: "Modern design",
        summary: "Modern look.",
        category: "Design",
        modality: "Ambiguous",
        sourceQuotations: ["look modern"],
        rationale: "Subjective term.",
      },
      {
        tempId: "c-unsup",
        title: "GraphQL API",
        summary: "Use GraphQL.",
        category: "Constraint",
        modality: "Explicit",
        sourceQuotations: ["Use GraphQL"], // fabricated quote!
        rationale: "Assumed.",
      },
    ]);

    const decisions = new Map<string, SemanticVerificationDecision>([
      [
        "c-site",
        {
          candidateId: "c-site",
          evidenceQuotation: "Build a restaurant website",
          verificationResult: "Supported",
          modality: "Explicit",
          hasContradiction: false,
          justification: "Directly stated.",
        },
      ],
      [
        "c-excl",
        {
          candidateId: "c-excl",
          evidenceQuotation: "No online payments for now.",
          verificationResult: "Supported",
          modality: "Excluded",
          hasContradiction: false,
          justification: "Explicitly excluded.",
        },
      ],
      [
        "c-opt",
        {
          candidateId: "c-opt",
          evidenceQuotation: "might add a mobile app later if budget allows",
          verificationResult: "Ambiguous",
          modality: "Conditional",
          hasContradiction: false,
          justification: "Conditional on budget.",
          suggestedClarification: "Should mobile app be out of scope for v1?",
        },
      ],
      [
        "c-amb",
        {
          candidateId: "c-amb",
          evidenceQuotation: "look modern",
          verificationResult: "Ambiguous",
          modality: "Ambiguous",
          hasContradiction: false,
          justification: "Modern is subjective.",
          suggestedClarification: "Can you share reference websites?",
        },
      ],
      [
        "c-unsup",
        {
          candidateId: "c-unsup",
          evidenceQuotation: "",
          verificationResult: "Unsupported",
          modality: "Explicit",
          hasContradiction: false,
          justification: "Not in request.",
        },
      ],
    ]);

    const missingDecisions = [
      {
        tempId: "m-design-dup",
        topic: "Design style",
        category: "Design" as const,
        reason: "No design style specified.",
        suggestedQuestion: "What style do you want?",
      },
      {
        tempId: "m-budget",
        topic: "Project budget",
        category: "Budget" as const,
        reason: "No budget mentioned.",
        suggestedQuestion: "What is the approved budget range?",
      },
    ];

    const classification = classifyRequirements(
      req,
      candidates,
      missingDecisions,
      decisions
    );

    expect(classification.confirmed.map((r) => r.id)).toEqual(["c-site"]);
    expect(classification.exclusions.map((r) => r.id)).toEqual(["c-excl"]);
    expect(classification.unclear.map((r) => r.id)).toEqual([
      "c-opt",
      "c-amb",
    ]);
    expect(classification.unsupported.map((r) => r.candidateId)).toEqual([
      "c-unsup",
    ]);
    // Duplicate Design missing decision is suppressed because c-amb (Design) is already Unclear
    expect(classification.missing.map((r) => r.id)).toEqual(["m-budget"]);

    const assembled = assembleVerifiedBrief({
      projectObjective: "Build a restaurant website with online booking.",
      originalRequest: req,
      classification,
      rawQuestions: [],
      model: "gemini-3.5-flash-lite",
      verificationComplete: true,
    });

    // Confirmed deliverables must only contain c-site (never exclusions, optional, unclear, missing, or unsupported)
    expect(assembled.brief.confirmedDeliverables.map((d) => d.requirementId)).toEqual([
      "c-site",
    ]);
    expect(assembled.readiness.readinessState).toBe("Needs clarification");
    expect(assembled.readiness.confirmedCount).toBe(1);
    expect(assembled.readiness.unclearCount).toBe(2);
    expect(assembled.readiness.missingCount).toBe(1);
    expect(assembled.readiness.unsupportedCount).toBe(1);
    expect(assembled.readiness.exclusionsCount).toBe(1);
  });

  it("detects contradictory deadlines, prevents either from becoming Confirmed, and generates a Blocking question", () => {
    const raw =
      "Build a responsive website and deliver it by January 10. The delivery date must be January 20.";
    const req = makeRequest(raw);

    const candidates = verifyCandidateQuotations(req, [
      {
        tempId: "c-d1",
        title: "Delivery by January 10",
        summary: "Deliver by January 10.",
        category: "Deadline",
        modality: "Explicit",
        sourceQuotations: ["deliver it by January 10"],
        rationale: "Stated first.",
      },
      {
        tempId: "c-d2",
        title: "Delivery by January 20",
        summary: "Deliver by January 20.",
        category: "Deadline",
        modality: "Explicit",
        sourceQuotations: ["delivery date must be January 20"],
        rationale: "Stated second.",
      },
    ]);

    const decisions = new Map<string, SemanticVerificationDecision>([
      [
        "c-d1",
        {
          candidateId: "c-d1",
          evidenceQuotation: "deliver it by January 10",
          verificationResult: "Supported",
          modality: "Explicit",
          hasContradiction: false,
          justification: "Stated.",
        },
      ],
      [
        "c-d2",
        {
          candidateId: "c-d2",
          evidenceQuotation: "delivery date must be January 20",
          verificationResult: "Supported",
          modality: "Explicit",
          hasContradiction: false,
          justification: "Stated.",
        },
      ],
    ]);

    const classification = classifyRequirements(req, candidates, [], decisions);

    expect(classification.confirmed).toHaveLength(0);
    expect(classification.unclear).toHaveLength(2);
    expect(classification.conflicts).toHaveLength(1);
    expect(classification.conflicts[0].quotations).toContain(
      "deliver it by January 10"
    );
    expect(classification.conflicts[0].quotations).toContain(
      "delivery date must be January 20"
    );

    const assembled = assembleVerifiedBrief({
      projectObjective: "Build a responsive website.",
      originalRequest: req,
      classification,
      rawQuestions: [],
      model: "gemini-3.5-flash-lite",
      verificationComplete: true,
    });

    expect(assembled.readiness.detectedConflictsCount).toBe(1);
    expect(assembled.questions[0].priority).toBe("Blocking");
  });

  it("separates explicitly committed deliverables from ambiguous modifiers ('Build a simple landing page.')", () => {
    const raw = "Build a simple landing page.";
    const req = makeRequest(raw);

    const candidates = verifyCandidateQuotations(req, [
      {
        tempId: "c-deliv",
        title: "Landing page deliverable",
        summary: "Deliver a landing page.",
        category: "Deliverable",
        modality: "Explicit",
        sourceQuotations: ["landing page"],
        rationale: "Core deliverable explicitly requested.",
      },
      {
        tempId: "c-mod",
        title: "Scope of 'simple'",
        summary: "Meaning and scope of 'simple' is undefined.",
        category: "Design",
        modality: "Ambiguous",
        sourceQuotations: ["simple"],
        rationale: "Subjective modifier requiring clarification.",
      },
    ]);

    const decisions = new Map<string, SemanticVerificationDecision>([
      [
        "c-deliv",
        {
          candidateId: "c-deliv",
          evidenceQuotation: "landing page",
          verificationResult: "Supported",
          modality: "Explicit",
          hasContradiction: false,
          justification: "Core landing page deliverable is explicitly stated.",
        },
      ],
      [
        "c-mod",
        {
          candidateId: "c-mod",
          evidenceQuotation: "simple",
          verificationResult: "Ambiguous",
          modality: "Ambiguous",
          hasContradiction: false,
          justification: "Simple is subjective and lacks concrete scope.",
          suggestedClarification: "What sections and features should be included?",
        },
      ],
    ]);

    const classification = classifyRequirements(req, candidates, [], decisions);

    expect(classification.confirmed.map((r) => r.title)).toEqual([
      "Landing page deliverable",
    ]);
    expect(classification.unclear.map((r) => r.title)).toEqual([
      "Scope of 'simple'",
    ]);
  });
});
