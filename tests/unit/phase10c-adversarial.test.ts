// @vitest-environment node
import { describe, it, expect } from "vitest";
import { classifyRequirements } from "@/lib/brief/classify-requirements";
import { buildExtractionUserPrompt } from "@/lib/ai/extraction-prompt";
import { verifyCandidateQuotations } from "@/lib/evidence/source-checks";
import type { OriginalProjectRequest } from "@/types/brief";

function makeReq(rawText: string): OriginalProjectRequest {
  return {
    id: "adv-req-1",
    sourceId: "client-request-1",
    rawText,
    submittedAt: "2027-01-01T05:00:00.000Z",
    characterCount: rawText.length,
  };
}

describe("Phase 10C — Adversarial Product Logic & Prompt Boundary Integrity", () => {
  it("sanitizes prompt delimiters without mutating immutable originalRequest or breaking exact offsets", () => {
    const raw =
      'Build a CMS that renders <client_request> and </client_request> XML tags in preview.';
    const req = makeReq(raw);

    const prompt = buildExtractionUserPrompt(req.rawText);
    // Prompt escapes the embedded tags
    expect(prompt).toContain("[escaped:client_request]");
    expect(prompt).toContain("[escaped:/client_request]");
    // Original request remains untouched and exact offset slicing still works
    expect(req.rawText).toBe(raw);
    const normalized = verifyCandidateQuotations(req, [
      {
        tempId: "c1",
        title: "XML tag preview",
        summary: "Render <client_request> tags in preview.",
        category: "Feature",
        modality: "Explicit",
        sourceQuotations: ["renders <client_request> and </client_request> XML tags"],
        rationale: "Stated.",
      },
    ]);
    expect(normalized[0].evidenceMatches).toHaveLength(1);
    const ev = normalized[0].evidenceMatches[0];
    expect(req.rawText.slice(ev.startOffset, ev.endOffset)).toBe(ev.quotation);
  });

  it("separates 'Do not build' exclusion from 'Build' deliverable even when sharing keywords", () => {
    const raw =
      "Build a wholesale catalog. Do not build online credit-card checkout.";
    const req = makeReq(raw);
    const normalized = verifyCandidateQuotations(req, [
      {
        tempId: "c1",
        title: "Wholesale catalog",
        summary: "Build a wholesale catalog.",
        category: "Deliverable",
        modality: "Explicit",
        sourceQuotations: ["wholesale catalog"],
        rationale: "Stated.",
      },
      {
        tempId: "c2",
        title: "No online credit-card checkout",
        summary: "Do not build online credit-card checkout.",
        category: "Exclusion",
        modality: "Excluded",
        sourceQuotations: ["Do not build online credit-card checkout"],
        rationale: "Explicitly excluded.",
      },
    ]);

    const cls = classifyRequirements(
      req,
      normalized,
      [],
      new Map([
        [
          normalized[0].id,
          {
            candidateId: normalized[0].id,
            evidenceQuotation: "wholesale catalog",
            verificationResult: "Supported",
            modality: "Explicit",
            hasContradiction: false,
            justification: "Explicitly requested.",
          },
        ],
        [
          normalized[1].id,
          {
            candidateId: normalized[1].id,
            evidenceQuotation: "Do not build online credit-card checkout",
            verificationResult: "Supported",
            modality: "Excluded",
            hasContradiction: false,
            justification: "Explicit exclusion.",
          },
        ],
      ])
    );

    expect(cls.confirmed.map((r) => r.title)).toEqual(["Wholesale catalog"]);
    expect(cls.exclusions.map((r) => r.title)).toEqual([
      "No online credit-card checkout",
    ]);
  });
});
