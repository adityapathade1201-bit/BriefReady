import { describe, expect, it } from "vitest";
import { verifyCandidateQuotations } from "@/lib/evidence/source-checks";
import type { OriginalProjectRequest } from "@/types/brief";

function makeRequest(rawText: string): OriginalProjectRequest {
  return Object.freeze({
    id: "req-test-1",
    sourceId: "client-request-1",
    rawText,
    submittedAt: "2026-12-31T05:00:00.000Z",
    characterCount: rawText.length,
  });
}

describe("verifyCandidateQuotations (preliminary source checks)", () => {
  it("matches exact quotations and computes accurate character offsets", () => {
    const raw =
      "Build a restaurant website with online booking. It must work on mobile.";
    const req = makeRequest(raw);

    const [cand] = verifyCandidateQuotations(req, [
      {
        tempId: "c-1",
        title: "Online booking",
        summary: "Restaurant website must support online booking.",
        category: "Feature",
        modality: "Explicit",
        sourceQuotations: ["online booking"],
        rationale: "Explicitly requested in the first sentence.",
      },
    ]);

    expect(cand.quotationCheckStatus).toBe("Matched");
    expect(cand.semanticVerificationStatus).toBe("PendingPhase2");
    expect(cand.evidenceMatches).toHaveLength(1);
    const match = cand.evidenceMatches[0];
    expect(match.startOffset).toBe(raw.indexOf("online booking"));
    expect(match.endOffset).toBe(match.startOffset + "online booking".length);
    expect(raw.slice(match.startOffset, match.endOffset)).toBe(
      "online booking"
    );
    expect(match.matchCount).toBe(1);
    expect(cand.rejectedQuotations).toHaveLength(0);
  });

  it("rejects fabricated or nonexistent source quotations", () => {
    const req = makeRequest("Build a restaurant website with online booking.");

    const [cand] = verifyCandidateQuotations(req, [
      {
        tempId: "c-2",
        title: "POS integration",
        summary: "Integrate with Square POS.",
        category: "Feature",
        modality: "Explicit",
        sourceQuotations: ["integrate with Square POS"],
        rationale: "Hallucinated requirement.",
      },
    ]);

    expect(cand.quotationCheckStatus).toBe("Unmatched");
    expect(cand.evidenceMatches).toHaveLength(0);
    expect(cand.rejectedQuotations).toHaveLength(1);
    expect(cand.rejectedQuotations[0].quotation).toBe(
      "integrate with Square POS"
    );
  });

  it("flags repeated quotations without inventing extra source locations", () => {
    const raw =
      "Phase 1 needs mobile support. Phase 2 also needs mobile support.";
    const req = makeRequest(raw);

    const [cand] = verifyCandidateQuotations(req, [
      {
        tempId: "c-3",
        title: "Mobile support",
        summary: "Must support mobile.",
        category: "NonFunctional",
        modality: "Explicit",
        sourceQuotations: ["mobile support"],
        rationale: "Mentioned twice in client request.",
      },
    ]);

    expect(cand.quotationCheckStatus).toBe("RepeatedMatch");
    expect(cand.evidenceMatches).toHaveLength(1);
    expect(cand.evidenceMatches[0].matchCount).toBe(2);
    expect(cand.evidenceMatches[0].matchStatus).toBe("RepeatedMatch");
  });

  it("preserves optional, conditional, and excluded modalities without mutating originalRequest", () => {
    const raw =
      "Create an e-commerce site. No online payments for now. We might add a mobile app later if the budget allows.";
    const req = makeRequest(raw);

    const results = verifyCandidateQuotations(req, [
      {
        tempId: "c-excl",
        title: "No online payments",
        summary: "Online payments are explicitly excluded for now.",
        category: "Exclusion",
        modality: "Excluded",
        sourceQuotations: ["No online payments for now."],
        rationale: "Explicit scope exclusion.",
      },
      {
        tempId: "c-cond",
        title: "Mobile app",
        summary: "Optional future mobile app if budget allows.",
        category: "Deliverable",
        modality: "Conditional",
        sourceQuotations: ["might add a mobile app later if the budget allows"],
        rationale: "Conditional on budget.",
      },
    ]);

    expect(results[0].category).toBe("Exclusion");
    expect(results[0].modality).toBe("Excluded");
    expect(results[1].modality).toBe("Conditional");
    expect(req.rawText).toBe(raw);
  });
});
