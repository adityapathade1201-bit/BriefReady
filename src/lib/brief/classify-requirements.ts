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

function extractDecisionScope(category: RequirementCategory, text: string): string {
  const lower = text.toLowerCase();
  if (category === "Deadline") {
    const numbered = lower.match(/\b(phase|milestone|stage|sprint|release|v)\s*[-_#:]?\s*(\d+)\b/);
    if (numbered) return `Deadline:${numbered[1]}_${numbered[2]}`;
    const named = lower.match(/\b(mvp|alpha|beta|pilot|prototype|soft launch|final launch|production|handoff)\b/);
    if (named) return `Deadline:${named[1].replace(/\s+/g, "_")}`;
    return "Deadline:general";
  }
  if (category === "Budget") {
    const scoped = lower.match(/\b(development|dev|marketing|design|hosting|maintenance|infrastructure|qa|testing|phase\s*\d+|monthly|annual)\b/);
    if (scoped) return `Budget:${scoped[1].replace(/\s+/g, "_")}`;
    return "Budget:general";
  }
  return `${category}:general`;
}

function extractNormalizedValueSignature(category: RequirementCategory, text: string): string | null {
  const lower = text.toLowerCase();
  if (category === "Budget") {
    const m = lower.match(/(?:₹|€|£|\$|inr|usd|eur|gbp|rs\.?)\s*([\d,]+(?:\.\d+)?)/i) ??
      lower.match(/([\d,]+(?:\.\d+)?)\s*(?:inr|usd|eur|gbp|dollars|rupees)/i);
    if (m) return m[1].replace(/,/g, "");
  }
  if (category === "Deadline") {
    const m = lower.match(/\b(?:jan(?:uary)?|feb(?:ruary)?|mar(?:ch)?|apr(?:il)?|may|jun(?:e)?|jul(?:y)?|aug(?:ust)?|sep(?:tember)?|oct(?:ober)?|nov(?:ember)?|dec(?:ember)?)\s+\d{1,2}(?:,?\s*\d{4})?\b|\b\d{4}-\d{2}-\d{2}\b/);
    if (m) return m[0].replace(/\s+/g, " ").trim();
  }
  return null;
}

function isNonImplementationDiscoveryOrAdmin(
  candidate: NormalizedRequirementCandidate
): boolean {
  const combined = `${candidate.title} ${candidate.summary}`.toLowerCase();
  const quotes = candidate.evidenceMatches.map((m) => m.quotation.toLowerCase()).join(" ");
  const text = `${combined} ${quotes}`;

  // Software-implemented scheduling features (e.g., "CRM that lets sales reps schedule intro calls") remain valid scope
  const describesSoftwareFeature =
    /\b(lets?|allows?|enables?|feature|functionality|module|tool|crm|portal|app|system|platform|users?|sales\s+rep(?:resentative)?s?|customers?|clients?\s+to\s+book)\b/.test(
      text
    ) && !/\b(kickoff meeting|intro call to discuss|schedule an intro call|arrange a .*kickoff)\b/.test(text);

  if (describesSoftwareFeature) {
    return false;
  }

  const isAdminOrDiscoveryCall =
    /\b(intro(?:ductory)?\s+call|kickoff\s+meeting|discovery\s+call|schedule\s+(?:a|an)\s+(?:call|chat|meeting)|arrange\s+(?:a|an)\s+.*meeting)\b/.test(
      text
    );
  const isExploratoryIntent =
    /\b(exploring\s+(?:software\s+)?options|considering\s+(?:a|an)\s+(?:website|app|portal|platform|system)|thinking\s+about)\b/.test(
      text
    );

  return isAdminOrDiscoveryCall || isExploratoryIntent;
}

function decisionEvidenceMatchesCandidate(
  originalRequest: OriginalProjectRequest,
  candidate: NormalizedRequirementCandidate,
  evidenceQuotation: string
): boolean {
  const trimmed = evidenceQuotation.trim();
  if (!trimmed) return false;
  // Must exist verbatim in originalRequest AND match (or overlap with) a validated candidate quotation
  if (!originalRequest.rawText.includes(trimmed)) return false;
  return candidate.evidenceMatches.some(
    (m) =>
      m.quotation === trimmed ||
      m.quotation.includes(trimmed) ||
      trimmed.includes(m.quotation)
  );
}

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

    const verifierQuoteValid = decision
      ? decisionEvidenceMatchesCandidate(
          originalRequest,
          candidate,
          decision.evidenceQuotation
        )
      : false;

    // Gate 1: Reject fabricated, missing-evidence, or semantically unsupported candidates
    if (
      evidence.length === 0 ||
      !decision ||
      !verifierQuoteValid ||
      decision.verificationResult === "Unsupported" ||
      decision.verificationResult === "Not applicable"
    ) {
      unsupported.push({
        candidateId: candidate.id,
        title: candidate.title,
        reason:
          evidence.length === 0 || !verifierQuoteValid
            ? "No verbatim source evidence matched both the original request and semantic verifier."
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
    const extractionWasUncertain =
      candidate.modality === "Optional" ||
      candidate.modality === "Conditional" ||
      candidate.modality === "Ambiguous";
    const modalityAgreed =
      !extractionWasUncertain || effectiveModality === candidate.modality;

    const isDiscoveryOrAdmin = isNonImplementationDiscoveryOrAdmin(candidate);

    const canBeConfirmed =
      !hasRepeatedLocation &&
      hasUniquelyLocatedEvidence &&
      verifierQuoteValid &&
      decision.justification.trim().length > 0 &&
      decision.verificationResult === "Supported" &&
      !decision.hasContradiction &&
      modalityAgreed &&
      !isDiscoveryOrAdmin &&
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

  // Conflict Detection: only flag incompatible values within the SAME decision scope
  for (const category of SINGLE_VALUE_CONFLICT_CATEGORIES) {
    const inCategory = [
      ...confirmed.filter((r) => r.category === category),
      ...unclear.filter((r) => r.category === category),
    ];

    const byScope = new Map<string, ExtractedRequirement[]>();
    for (const req of inCategory) {
      const scope = extractDecisionScope(
        category,
        `${req.title} ${req.description} ${req.evidence.map((e) => e.quotation).join(" ")}`
      );
      const list = byScope.get(scope) ?? [];
      list.push(req);
      byScope.set(scope, list);
    }

    for (const [scope, scopedReqs] of byScope.entries()) {
      if (scopedReqs.length <= 1) continue;

      const valueSigs = new Set(
        scopedReqs
          .map((r) =>
            extractNormalizedValueSignature(
              category,
              `${r.title} ${r.description} ${r.evidence.map((e) => e.quotation).join(" ")}`
            )
          )
          .filter((v): v is string => v !== null)
      );

      // Repeated identical values (e.g., INR 25,000 mentioned twice) are NOT a conflict
      if (valueSigs.size <= 1 && scopedReqs.every((r) => !decisionsByCandidateId.get(r.id)?.hasContradiction)) {
        continue;
      }

      const quotations = Array.from(
        new Set(scopedReqs.flatMap((r) => r.evidence.map((e) => e.quotation)))
      );
      const conflictId = `conflict-${scope.toLowerCase().replace(/[^a-z0-9]+/g, "-")}`;
      conflicts.push({
        id: conflictId,
        category,
        description: `Multiple potentially conflicting ${category.toLowerCase()} statements were found for ${scope}.`,
        quotations,
        requirementIds: scopedReqs.map((r) => r.id),
      });

      const conflictIds = new Set(scopedReqs.map((r) => r.id));
      for (let i = confirmed.length - 1; i >= 0; i--) {
        if (conflictIds.has(confirmed[i].id)) {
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

  // Deduplication: suppress duplicate Missing items only when the same decision scope is already covered
  const coveredSingletonScopes = new Set<string>();
  for (const req of [...confirmed, ...unclear]) {
    if (DEDUP_SINGLETON_CATEGORIES.has(req.category)) {
      coveredSingletonScopes.add(
        extractDecisionScope(req.category, `${req.title} ${req.description}`)
      );
    }
  }

  const seenMissingKeys = new Set<string>();
  for (const item of missingDecisions) {
    const mappedCat = mapCandidateCategory(item.category);
    const missingScope = extractDecisionScope(
      mappedCat,
      `${item.topic} ${item.reason}`
    );
    if (
      DEDUP_SINGLETON_CATEGORIES.has(mappedCat) &&
      coveredSingletonScopes.has(missingScope)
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
