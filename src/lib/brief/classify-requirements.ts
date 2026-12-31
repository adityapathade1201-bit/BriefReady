import { buildVerifiedSourceEvidence } from "@/lib/evidence/source-checks";
import type {
  ExtractedRequirement,
  OriginalProjectRequest,
  RequirementCategory,
} from "@/types/brief";
import type {
  CandidateCategory,
  NormalizedRequirementCandidate,
  RawMissingDecision,
} from "@/types/extraction";
import type {
  DetectedConflict,
  SemanticVerificationDecision,
  UnsupportedCandidateDiagnostic,
} from "@/types/verification";

export function mapCandidateCategory(
  category: CandidateCategory
): RequirementCategory {
  switch (category) {
    case "NonFunctional":
      return "Constraint";
    case "AcceptanceCriteria":
      return "Acceptance criteria";
    default:
      return category;
  }
}

export interface ClassificationOutput {
  confirmed: ExtractedRequirement[];
  unclear: ExtractedRequirement[];
  missing: ExtractedRequirement[];
  exclusions: ExtractedRequirement[];
  unsupported: UnsupportedCandidateDiagnostic[];
  conflicts: DetectedConflict[];
  suggestedQuestionsByReqId: Map<string, string>;
}

const SINGLE_VALUE_CONFLICT_CATEGORIES = new Set<RequirementCategory>([
  "Deadline",
  "Budget",
]);

const DEDUP_SINGLETON_CATEGORIES = new Set<RequirementCategory>([
  "Deadline",
  "Budget",
  "Design",
]);

export function classifyRequirements(
  originalRequest: OriginalProjectRequest,
  candidates: readonly NormalizedRequirementCandidate[],
  missingDecisions: readonly RawMissingDecision[],
  decisionsByCandidateId: ReadonlyMap<string, SemanticVerificationDecision>
): ClassificationOutput {
  const confirmed: ExtractedRequirement[] = [];
  const unclear: ExtractedRequirement[] = [];
  const missing: ExtractedRequirement[] = [];
  const exclusions: ExtractedRequirement[] = [];
  const unsupported: UnsupportedCandidateDiagnostic[] = [];
  const conflicts: DetectedConflict[] = [];
  const suggestedQuestionsByReqId = new Map<string, string>();

  for (const candidate of candidates) {
    const decision = decisionsByCandidateId.get(candidate.id);
    const { evidence, hasUniquelyLocatedEvidence, hasRepeatedLocation } =
      buildVerifiedSourceEvidence(originalRequest, candidate);
    const mappedCategory = mapCandidateCategory(candidate.category);

    // Gate 1: Reject fabricated, missing-evidence, or semantically unsupported candidates
    if (
      evidence.length === 0 ||
      !decision ||
      decision.verificationResult === "Unsupported" ||
      decision.verificationResult === "Not applicable"
    ) {
      unsupported.push({
        candidateId: candidate.id,
        title: candidate.title,
        reason:
          evidence.length === 0
            ? "No verbatim source evidence found in the original request."
            : decision?.justification ??
              "Candidate was not semantically supported by the original request.",
        rejectedQuotations: candidate.rejectedQuotations.map(
          (r) => r.quotation
        ),
      });
      continue;
    }

    const effectiveModality = decision.modality;
    const isExclusion =
      mappedCategory === "Exclusion" || effectiveModality === "Excluded";

    const canBeConfirmed =
      !hasRepeatedLocation &&
      hasUniquelyLocatedEvidence &&
      decision.verificationResult === "Supported" &&
      !decision.hasContradiction &&
      (effectiveModality === "Explicit" ||
        (isExclusion && effectiveModality === "Excluded"));

    if (isExclusion) {
      const exclReq: ExtractedRequirement = {
        id: candidate.id,
        title: candidate.title,
        description: candidate.summary,
        status: canBeConfirmed ? "Confirmed" : "Unclear",
        category: "Exclusion",
        evidence,
        verificationResult: canBeConfirmed ? "Supported" : "Ambiguous",
        origin: "ai-verified",
        humanEdited: false,
      };

      if (canBeConfirmed) {
        exclusions.push(exclReq);
      } else {
        unclear.push(exclReq);
        if (decision.suggestedClarification) {
          suggestedQuestionsByReqId.set(
            exclReq.id,
            decision.suggestedClarification
          );
        }
      }
      continue;
    }

    if (canBeConfirmed) {
      confirmed.push({
        id: candidate.id,
        title: candidate.title,
        description: candidate.summary,
        status: "Confirmed",
        category: mappedCategory,
        evidence,
        verificationResult: "Supported",
        origin: "ai-verified",
        humanEdited: false,
      });
    } else {
      const ambiguityReason = hasRepeatedLocation
        ? "Source quotation appears multiple times; exact occurrence is unresolved."
        : decision.contradictionNote || decision.justification;

      const unclearReq: ExtractedRequirement = {
        id: candidate.id,
        title: candidate.title,
        description: `${candidate.summary} (${ambiguityReason})`,
        status: "Unclear",
        category: mappedCategory,
        evidence,
        verificationResult: "Ambiguous",
        origin: "ai-verified",
        humanEdited: false,
      };
      unclear.push(unclearReq);
      if (decision.suggestedClarification) {
        suggestedQuestionsByReqId.set(
          unclearReq.id,
          decision.suggestedClarification
        );
      }
    }
  }

  // Conflict Detection: incompatible single-value requirements (e.g., two Deadlines or two Budgets)
  for (const category of SINGLE_VALUE_CONFLICT_CATEGORIES) {
    const inCategory = [
      ...confirmed.filter((r) => r.category === category),
      ...unclear.filter((r) => r.category === category),
    ];

    if (inCategory.length > 1) {
      const quotations = Array.from(
        new Set(inCategory.flatMap((r) => r.evidence.map((e) => e.quotation)))
      );
      const conflictId = `conflict-${category.toLowerCase()}`;
      conflicts.push({
        id: conflictId,
        category,
        description: `Multiple potentially conflicting ${category.toLowerCase()} statements were found in the request.`,
        quotations,
        requirementIds: inCategory.map((r) => r.id),
      });

      // Prevent any conflicting requirement from remaining Confirmed
      for (let i = confirmed.length - 1; i >= 0; i--) {
        if (confirmed[i].category === category) {
          const [demoted] = confirmed.splice(i, 1);
          unclear.push({
            ...demoted,
            status: "Unclear",
            verificationResult: "Ambiguous",
            description: `${demoted.description} (Flagged due to conflicting ${category.toLowerCase()} statements.)`,
          });
        }
      }
    }
  }

  // Also record explicit semantic contradictions flagged on individual candidates
  for (const candidate of candidates) {
    const decision = decisionsByCandidateId.get(candidate.id);
    if (decision?.hasContradiction) {
      const alreadyGrouped = conflicts.some((c) =>
        c.requirementIds.includes(candidate.id)
      );
      if (!alreadyGrouped) {
        conflicts.push({
          id: `conflict-${candidate.id}`,
          category: mapCandidateCategory(candidate.category),
          description:
            decision.contradictionNote ||
            "Contradictory statement detected in the client request.",
          quotations: candidate.evidenceMatches.map((m) => m.quotation),
          requirementIds: [candidate.id],
        });
      }
    }
  }

  // Deduplication: suppress duplicate Missing items when an Unclear or Confirmed singleton already covers that category
  const coveredSingletonCategories = new Set<RequirementCategory>();
  for (const req of [...confirmed, ...unclear]) {
    if (DEDUP_SINGLETON_CATEGORIES.has(req.category)) {
      coveredSingletonCategories.add(req.category);
    }
  }

  const seenMissingKeys = new Set<string>();
  for (const item of missingDecisions) {
    const mappedCat = mapCandidateCategory(item.category);
    if (
      DEDUP_SINGLETON_CATEGORIES.has(mappedCat) &&
      coveredSingletonCategories.has(mappedCat)
    ) {
      continue;
    }

    const dedupKey = `${mappedCat}:${item.topic.trim().toLowerCase()}`;
    if (seenMissingKeys.has(dedupKey)) {
      continue;
    }
    seenMissingKeys.add(dedupKey);

    const missingReq: ExtractedRequirement = {
      id: item.tempId,
      title: item.topic,
      description: `To be confirmed — ${item.reason}`,
      status: "Missing",
      category: mappedCat,
      evidence: [],
      verificationResult: "Not applicable",
      origin: "ai-verified",
      humanEdited: false,
    };
    missing.push(missingReq);
    suggestedQuestionsByReqId.set(missingReq.id, item.suggestedQuestion);
  }

  return {
    confirmed,
    unclear,
    missing,
    exclusions,
    unsupported,
    conflicts,
    suggestedQuestionsByReqId,
  };
}
