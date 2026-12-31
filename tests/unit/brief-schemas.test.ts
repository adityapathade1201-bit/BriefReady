import { describe, expect, it } from "vitest";
import {
  AnalysisErrorResponseSchema,
  AnalysisResponseSchema,
  AnalysisSuccessResponseSchema,
  ConfirmedDeliverableItemSchema,
  ExtractedRequirementSchema,
  StructuredProjectBriefSchema,
} from "@/schemas/brief";
import type { OriginalProjectRequest } from "@/types/brief";

const RAW_TEXT =
  "We need a 5-page marketing website with a contact form by May 15. Do not include e-commerce checkout. We want it to feel modern.";

const BASE_REQUEST: OriginalProjectRequest = {
  id: "req-1",
  sourceId: "client-request-1",
  rawText: RAW_TEXT,
  submittedAt: "2026-12-31T04:00:00.000Z",
  characterCount: RAW_TEXT.length,
};

function sliceEvidence(phrase: string) {
  const startOffset = RAW_TEXT.indexOf(phrase);
  if (startOffset === -1) {
    throw new Error(`Phrase not found in RAW_TEXT: ${phrase}`);
  }
  return {
    quotation: phrase,
    sourceId: BASE_REQUEST.sourceId,
    startOffset,
    endOffset: startOffset + phrase.length,
  };
}

describe("BriefReady shared data contracts", () => {
  it("accepts a valid Confirmed requirement with exact source evidence", () => {
    const result = ExtractedRequirementSchema.safeParse({
      id: "r-1",
      title: "5-page marketing website",
      description: "Build a 5-page marketing website with a contact form.",
      status: "Confirmed",
      category: "Deliverable",
      evidence: [sliceEvidence("5-page marketing website with a contact form")],
      verificationResult: "Supported",
      origin: "ai-verified",
      humanEdited: false,
    });

    expect(result.success).toBe(true);
  });

  it("rejects a Confirmed requirement without source evidence", () => {
    const result = ExtractedRequirementSchema.safeParse({
      id: "r-1",
      title: "5-page marketing website",
      description: "Build a 5-page marketing website.",
      status: "Confirmed",
      category: "Deliverable",
      evidence: [],
      verificationResult: "Supported",
      origin: "ai-verified",
      humanEdited: false,
    });

    expect(result.success).toBe(false);
  });

  it("prevents unresolved or unsupported requirements from becoming Confirmed", () => {
    const ambiguous = ExtractedRequirementSchema.safeParse({
      id: "r-2",
      title: "Modern design",
      description: "Website should feel modern.",
      status: "Confirmed",
      category: "Design",
      evidence: [sliceEvidence("We want it to feel modern.")],
      verificationResult: "Ambiguous",
      origin: "ai-verified",
      humanEdited: false,
    });

    expect(ambiguous.success).toBe(false);
  });

  it("requires Unclear requirements to reference original wording", () => {
    const withoutEvidence = ExtractedRequirementSchema.safeParse({
      id: "r-2",
      title: "Modern design",
      description: "Unclear what 'modern' visual style is expected.",
      status: "Unclear",
      category: "Design",
      evidence: [],
      verificationResult: "Ambiguous",
      origin: "ai-verified",
      humanEdited: false,
    });

    const withEvidence = ExtractedRequirementSchema.safeParse({
      id: "r-2",
      title: "Modern design",
      description: "Unclear what 'modern' visual style is expected.",
      status: "Unclear",
      category: "Design",
      evidence: [sliceEvidence("We want it to feel modern.")],
      verificationResult: "Ambiguous",
      origin: "ai-verified",
      humanEdited: false,
    });

    expect(withoutEvidence.success).toBe(false);
    expect(withEvidence.success).toBe(true);
  });

  it("rejects Missing requirements that contain fabricated quotations", () => {
    const withFabricatedQuote = ExtractedRequirementSchema.safeParse({
      id: "r-3",
      title: "Project budget",
      description: "No budget range was specified.",
      status: "Missing",
      category: "Budget",
      evidence: [sliceEvidence("May 15")],
      verificationResult: "Not applicable",
      origin: "ai-verified",
      humanEdited: false,
    });

    const validMissing = ExtractedRequirementSchema.safeParse({
      id: "r-3",
      title: "Project budget",
      description: "No budget range was specified.",
      status: "Missing",
      category: "Budget",
      evidence: [],
      verificationResult: "Not applicable",
      origin: "ai-verified",
      humanEdited: false,
    });

    expect(withFabricatedQuote.success).toBe(false);
    expect(validMissing.success).toBe(true);
  });

  it("rejects exclusions in ConfirmedDeliverableItemSchema", () => {
    const result = ConfirmedDeliverableItemSchema.safeParse({
      id: "del-1",
      requirementId: "r-excl",
      title: "E-commerce checkout",
      category: "Exclusion",
      completed: false,
    });

    expect(result.success).toBe(false);
  });

  it("enforces human-edit provenance and rejects mismatched evidence offsets at brief level", () => {
    const validBrief = {
      title: "Marketing Website Brief",
      summary: "5-page marketing website with contact form.",
      originalRequest: BASE_REQUEST,
      requirements: [
        {
          id: "r-1",
          title: "5-page marketing website",
          description: "Build a 5-page marketing website with a contact form.",
          status: "Confirmed",
          category: "Deliverable",
          evidence: [
            sliceEvidence("5-page marketing website with a contact form"),
          ],
          verificationResult: "Supported",
          origin: "human-edited",
          humanEdited: true,
          editedAt: "2026-12-31T04:10:00.000Z",
        },
        {
          id: "r-2",
          title: "Project budget",
          description: "Client did not specify a budget.",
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
          requirementId: "r-1",
          title: "5-page marketing website",
          category: "Deliverable",
          completed: false,
        },
      ],
      exclusions: [
        {
          id: "r-excl",
          title: "No e-commerce checkout",
          description: "E-commerce checkout is explicitly excluded.",
          status: "Confirmed",
          category: "Exclusion",
          evidence: [sliceEvidence("Do not include e-commerce checkout.")],
          verificationResult: "Supported",
          origin: "ai-verified",
          humanEdited: false,
        },
      ],
      clarificationQuestions: [
        {
          id: "q-1",
          priority: "Blocking",
          question: "What is the approved budget range for this project?",
          rationale: "Budget is missing from the initial request.",
          relatedRequirementIds: ["r-2"],
        },
      ],
      metadata: {
        generatedAt: "2026-12-31T04:05:00.000Z",
        hasHumanEdits: true,
        lastHumanEditAt: "2026-12-31T04:10:00.000Z",
      },
    };

    expect(StructuredProjectBriefSchema.safeParse(validBrief).success).toBe(true);

    const responseCheck = AnalysisSuccessResponseSchema.safeParse({
      ok: true,
      requestId: "ana-1",
      originalRequest: BASE_REQUEST,
      brief: validBrief,
    });
    expect(responseCheck.success).toBe(true);

    const tamperedRequestResponse = AnalysisSuccessResponseSchema.safeParse({
      ok: true,
      requestId: "ana-1",
      originalRequest: BASE_REQUEST,
      brief: {
        ...validBrief,
        originalRequest: {
          ...BASE_REQUEST,
          rawText: "Altered text",
          characterCount: "Altered text".length,
        },
      },
    });
    expect(tamperedRequestResponse.success).toBe(false);
  });

  it("validates error response contract", () => {
    const errorRes = AnalysisErrorResponseSchema.safeParse({
      ok: false,
      requestId: "ana-2",
      error: {
        code: "AI_NOT_CONFIGURED",
        message: "AI analysis is not configured in Phase 0.",
        retryable: false,
      },
    });

    expect(errorRes.success).toBe(true);
    expect(AnalysisResponseSchema.safeParse(errorRes.data).success).toBe(true);
  });
});
