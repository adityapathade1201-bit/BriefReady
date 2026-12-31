import type { OriginalProjectRequest, SourceEvidence } from "@/types/brief";
import type {
  NormalizedRequirementCandidate,
  RawRequirementCandidate,
  RejectedQuotation,
  SourceMatchStatus,
  VerifiedSourceMatch,
} from "@/types/extraction";

function findAllExactOccurrences(text: string, quotation: string): number[] {
  if (!quotation) {
    return [];
  }

  const indices: number[] = [];
  let searchFrom = 0;
  while (searchFrom <= text.length - quotation.length) {
    const idx = text.indexOf(quotation, searchFrom);
    if (idx === -1) {
      break;
    }
    indices.push(idx);
    searchFrom = idx + quotation.length;
  }
  return indices;
}

/**
 * Validates a single quotation against the immutable original request and
 * calculates exact character offsets on the server. Never trusts AI-supplied offsets.
 */
export function matchQuotationDeterministically(
  originalRequest: OriginalProjectRequest,
  quotation: string
):
  | { ok: true; match: VerifiedSourceMatch }
  | { ok: false; rejected: RejectedQuotation } {
  if (quotation.trim().length === 0) {
    return {
      ok: false,
      rejected: {
        quotation,
        reason: "Quotation was empty or whitespace-only.",
      },
    };
  }

  const rawText = originalRequest.rawText;
  const occurrences = findAllExactOccurrences(rawText, quotation);

  if (occurrences.length === 0) {
    return {
      ok: false,
      rejected: {
        quotation,
        reason: "Quotation does not appear verbatim in the original request.",
      },
    };
  }

  const firstStart = occurrences[0];
  const firstEnd = firstStart + quotation.length;
  const sliced = rawText.slice(firstStart, firstEnd);

  if (
    firstStart < 0 ||
    firstEnd > rawText.length ||
    firstEnd <= firstStart ||
    sliced !== quotation
  ) {
    return {
      ok: false,
      rejected: {
        quotation,
        reason: "Calculated character offsets failed substring verification.",
      },
    };
  }

  return {
    ok: true,
    match: {
      quotation,
      sourceId: originalRequest.sourceId,
      startOffset: firstStart,
      endOffset: firstEnd,
      matchCount: occurrences.length,
      matchStatus: occurrences.length === 1 ? "Matched" : "RepeatedMatch",
    },
  };
}

/**
 * Performs preliminary deterministic source-quotation matching against the immutable
 * original request. Exact substring matching does NOT prove semantic correctness.
 */
export function verifyCandidateQuotations(
  originalRequest: OriginalProjectRequest,
  candidates: readonly RawRequirementCandidate[]
): NormalizedRequirementCandidate[] {
  return candidates.map((candidate, index) => {
    const evidenceMatches: VerifiedSourceMatch[] = [];
    const rejectedQuotations: RejectedQuotation[] = [];

    for (const quotation of candidate.sourceQuotations) {
      const outcome = matchQuotationDeterministically(
        originalRequest,
        quotation
      );
      if (outcome.ok) {
        evidenceMatches.push(outcome.match);
      } else {
        rejectedQuotations.push(outcome.rejected);
      }
    }

    let quotationCheckStatus: SourceMatchStatus = "None";
    if (evidenceMatches.length > 0) {
      const hasRepeated = evidenceMatches.some(
        (m) => m.matchStatus === "RepeatedMatch"
      );
      quotationCheckStatus = hasRepeated ? "RepeatedMatch" : "Matched";
    } else if (rejectedQuotations.length > 0) {
      quotationCheckStatus = "Unmatched";
    }

    return {
      id: candidate.tempId || `cand-${index + 1}`,
      title: candidate.title,
      summary: candidate.summary,
      category: candidate.category,
      modality: candidate.modality,
      rationale: candidate.rationale,
      semanticVerificationStatus: "PendingPhase2",
      quotationCheckStatus,
      evidenceMatches,
      rejectedQuotations,
    };
  });
}

/**
 * Converts verified deterministic matches into Phase 0 SourceEvidence items,
 * re-validating offsets and flagging whether all locations are uniquely resolved.
 */
export function buildVerifiedSourceEvidence(
  originalRequest: OriginalProjectRequest,
  candidate: NormalizedRequirementCandidate
): {
  evidence: SourceEvidence[];
  hasUniquelyLocatedEvidence: boolean;
  hasRepeatedLocation: boolean;
} {
  const evidence: SourceEvidence[] = [];
  let hasRepeatedLocation = false;

  for (const match of candidate.evidenceMatches) {
    const recheck = matchQuotationDeterministically(
      originalRequest,
      match.quotation
    );
    if (!recheck.ok) {
      continue;
    }
    if (recheck.match.matchStatus === "RepeatedMatch") {
      hasRepeatedLocation = true;
    }
    evidence.push({
      quotation: recheck.match.quotation,
      sourceId: originalRequest.sourceId,
      startOffset: recheck.match.startOffset,
      endOffset: recheck.match.endOffset,
    });
  }

  return {
    evidence,
    hasUniquelyLocatedEvidence: evidence.length > 0 && !hasRepeatedLocation,
    hasRepeatedLocation,
  };
}
