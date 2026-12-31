import { StructuredProjectBriefSchema } from "@/schemas/brief";
import {
  computeExplainableReadiness,
  type ExplainableReadinessAssessment,
} from "@/lib/brief/readiness";
import type {
  ConfirmedDeliverableItem,
  ExtractedRequirement,
  OriginalProjectRequest,
  RequirementCategory,
  StructuredProjectBrief,
} from "@/types/brief";
import type { ClarificationVerifySuccessResponse } from "@/types/clarification";
import type {
  BriefReadinessSummary,
  DetectedConflict,
  VerifiedAnalyzeSuccessResponse,
} from "@/types/verification";

const DELIVERABLE_CATEGORIES = new Set<RequirementCategory>([
  "Deliverable",
  "Feature",
  "Design",
  "Acceptance criteria",
  "Other",
]);

export interface ClarificationAnswerEntry {
  questionId: string;
  requirementId: string;
  answerText: string;
  isVerifying: boolean;
  error: string | null;
  verification: ClarificationVerifySuccessResponse | null;
  resolutionStatus: "idle" | "proposed" | "accepted" | "declined";
}

export const MAX_VERSION_SNAPSHOTS = 15;

export interface BriefVersionSnapshot {
  versionNumber: number;
  timestamp: string;
  description: string;
  brief: StructuredProjectBrief;
  conflicts: DetectedConflict[];
  notes: string;
  explainableReadiness: ExplainableReadinessAssessment;
  clarificationAnswers: Record<string, ClarificationAnswerEntry>;
}

export interface VersionDiffSummary {
  fromVersion: number;
  toVersion: number;
  newlyConfirmed: string[];
  newlyUnclear: string[];
  resolvedQuestionsCount: number;
  scoreDelta: number;
}

export interface WorkingBriefState {
  originalRequest: OriginalProjectRequest;
  originalAnalysis: VerifiedAnalyzeSuccessResponse;
  workingBrief: StructuredProjectBrief;
  notes: string;
  clarificationAnswers: Record<string, ClarificationAnswerEntry>;
  conflicts: DetectedConflict[];
  readiness: BriefReadinessSummary;
  explainableReadiness: ExplainableReadinessAssessment;
  versions: BriefVersionSnapshot[];
}

function cloneBrief(brief: StructuredProjectBrief): StructuredProjectBrief {
  return structuredClone(brief);
}

export function recomputeDerivedBriefState(
  brief: StructuredProjectBrief,
  conflicts: readonly DetectedConflict[],
  verificationComplete: boolean
): {
  brief: StructuredProjectBrief;
  readiness: BriefReadinessSummary;
} {
  const existingCompletion = new Map(
    brief.confirmedDeliverables.map((d) => [d.requirementId, d.completed])
  );

  const confirmedDeliverables: ConfirmedDeliverableItem[] = brief.requirements
    .filter(
      (req) =>
        req.status === "Confirmed" && DELIVERABLE_CATEGORIES.has(req.category)
    )
    .map((req, idx) => ({
      id: `deliv-${idx + 1}`,
      requirementId: req.id,
      title: req.title,
      category: req.category,
      completed: existingCompletion.get(req.id) ?? false,
    }));

  const anyHumanEdited =
    brief.requirements.some((r) => r.humanEdited) ||
    brief.exclusions.some((e) => e.humanEdited) ||
    brief.metadata.hasHumanEdits;

  const confirmedCount = brief.requirements.filter(
    (r) => r.status === "Confirmed"
  ).length;
  const unclearCount = brief.requirements.filter(
    (r) => r.status === "Unclear"
  ).length;
  const missingCount = brief.requirements.filter(
    (r) => r.status === "Missing"
  ).length;
  const exclusionsCount = brief.exclusions.length;

  const countsSuffix = `(${confirmedCount} confirmed requirement(s), ${unclearCount} unclear, ${missingCount} missing, ${exclusionsCount} exclusion(s).)`;
  const updatedSummary = /\(\d+ confirmed requirement\(s\), \d+ unclear, \d+ missing, \d+ exclusion\(s\)\.\)$/.test(
    brief.summary
  )
    ? brief.summary.replace(
        /\(\d+ confirmed requirement\(s\), \d+ unclear, \d+ missing, \d+ exclusion\(s\)\.\)$/,
        countsSuffix
      )
    : brief.summary;

  const updatedBrief: StructuredProjectBrief = {
    ...brief,
    summary: updatedSummary,
    confirmedDeliverables,
    metadata: {
      ...brief.metadata,
      hasHumanEdits: anyHumanEdited,
    },
  };

  const unresolvedBlockersCount = updatedBrief.clarificationQuestions.filter(
    (q) => q.priority === "Blocking"
  ).length;
  const detectedConflictsCount = conflicts.length;
  const hasMissingCoreCategory =
    updatedBrief.requirements.length > 0 &&
    (["Deliverable", "Feature", "Budget", "Deadline", "Acceptance criteria"] as const).some(
      (cat) => !updatedBrief.requirements.some((r) => r.category === cat)
    );

  const readinessState = !verificationComplete
    ? "Verification incomplete"
    : unresolvedBlockersCount > 0 ||
        detectedConflictsCount > 0 ||
        unclearCount > 0 ||
        missingCount > 0 ||
        confirmedCount === 0 ||
        hasMissingCoreCategory
      ? "Needs clarification"
      : "Ready for human review";

  return {
    brief: updatedBrief,
    readiness: {
      readinessState,
      confirmedCount,
      unclearCount,
      missingCount,
      unsupportedCount: 0,
      unresolvedBlockersCount,
      detectedConflictsCount,
      exclusionsCount,
    },
  };
}

function appendVersionSnapshot(
  versions: readonly BriefVersionSnapshot[],
  description: string,
  brief: StructuredProjectBrief,
  conflicts: readonly DetectedConflict[],
  notes: string,
  explainableReadiness: ExplainableReadinessAssessment,
  clarificationAnswers: Record<string, ClarificationAnswerEntry> = {}
): BriefVersionSnapshot[] {
  const nextNumber =
    versions.length > 0
      ? versions[versions.length - 1].versionNumber + 1
      : 1;
  const snapshot: BriefVersionSnapshot = {
    versionNumber: nextNumber,
    timestamp: new Date().toISOString(),
    description,
    brief: structuredClone(brief),
    conflicts: structuredClone([...conflicts]),
    notes,
    explainableReadiness: structuredClone(explainableReadiness),
    clarificationAnswers: structuredClone(clarificationAnswers),
  };
  const updated = [...versions, snapshot];
  if (updated.length > MAX_VERSION_SNAPSHOTS) {
    return updated.slice(updated.length - MAX_VERSION_SNAPSHOTS);
  }
  return updated;
}

function countAcceptedClarifications(
  answers: Record<string, ClarificationAnswerEntry>
): number {
  return Object.values(answers).filter(
    (a) => a.resolutionStatus === "accepted"
  ).length;
}

export function initWorkingBriefState(
  analysis: VerifiedAnalyzeSuccessResponse
): WorkingBriefState {
  const workingBrief = cloneBrief(analysis.brief);
  const clarificationAnswers: Record<string, ClarificationAnswerEntry> = {};

  for (const q of workingBrief.clarificationQuestions) {
    clarificationAnswers[q.id] = {
      questionId: q.id,
      requirementId: q.relatedRequirementIds[0] ?? q.id,
      answerText: "",
      isVerifying: false,
      error: null,
      verification: null,
      resolutionStatus: "idle",
    };
  }

  const verificationComplete = analysis.verificationStatus === "Verified";
  const explainableReadiness = computeExplainableReadiness(
    workingBrief,
    analysis.conflicts,
    verificationComplete,
    0
  );

  const versions = appendVersionSnapshot(
    [],
    "Initial verified analysis",
    workingBrief,
    analysis.conflicts,
    "",
    explainableReadiness,
    clarificationAnswers
  );

  return {
    originalRequest: analysis.originalRequest,
    originalAnalysis: analysis,
    workingBrief,
    notes: "",
    clarificationAnswers,
    conflicts: [...analysis.conflicts],
    readiness: { ...analysis.readiness },
    explainableReadiness,
    versions,
  };
}

export function editRequirementInState(
  state: WorkingBriefState,
  reqId: string,
  updates: { title: string; description: string }
): WorkingBriefState {
  const now = new Date().toISOString();
  const title = updates.title.trim();
  const description = updates.description.trim();
  if (!title || !description) {
    return state;
  }

  const updateItem = (req: ExtractedRequirement): ExtractedRequirement => {
    if (req.id !== reqId) return req;
    const isNowUnclear =
      req.status === "Confirmed" || req.status === "Unclear";
    return {
      ...req,
      title,
      description,
      // Human edit must not inherit AI-verified Confirmed status when meaning changes
      status: req.status === "Missing" ? "Missing" : isNowUnclear ? "Unclear" : req.status,
      verificationResult:
        req.status === "Missing" ? "Not applicable" : "Ambiguous",
      origin: req.origin === "human-added" ? "human-added" : "human-edited",
      humanEdited: true,
      editedAt: now,
    };
  };

  const nextBrief: StructuredProjectBrief = {
    ...state.workingBrief,
    requirements: state.workingBrief.requirements.map(updateItem),
    exclusions: state.workingBrief.exclusions.map(updateItem),
    metadata: {
      ...state.workingBrief.metadata,
      hasHumanEdits: true,
      lastHumanEditAt: now,
    },
  };

  const derived = recomputeDerivedBriefState(
    nextBrief,
    state.conflicts,
    state.originalAnalysis.verificationStatus === "Verified"
  );

  const explainableReadiness = computeExplainableReadiness(
    derived.brief,
    state.conflicts,
    state.originalAnalysis.verificationStatus === "Verified",
    countAcceptedClarifications(state.clarificationAnswers)
  );

  return {
    ...state,
    workingBrief: derived.brief,
    readiness: derived.readiness,
    explainableReadiness,
    versions: appendVersionSnapshot(
      state.versions,
      `Edited requirement: ${title}`,
      derived.brief,
      state.conflicts,
      state.notes,
      explainableReadiness,
      state.clarificationAnswers
    ),
  };
}

export function restoreRequirementInState(
  state: WorkingBriefState,
  reqId: string
): WorkingBriefState {
  const origReq = state.originalAnalysis.brief.requirements.find(
    (r) => r.id === reqId
  );
  const origExcl = state.originalAnalysis.brief.exclusions.find(
    (r) => r.id === reqId
  );

  if (!origReq && !origExcl) {
    return state;
  }

  const nextBrief: StructuredProjectBrief = {
    ...state.workingBrief,
    requirements: origReq
      ? state.workingBrief.requirements.map((r) =>
          r.id === reqId ? structuredClone(origReq) : r
        )
      : state.workingBrief.requirements,
    exclusions: origExcl
      ? state.workingBrief.exclusions.map((e) =>
          e.id === reqId ? structuredClone(origExcl) : e
        )
      : state.workingBrief.exclusions,
  };

  const anyHuman =
    nextBrief.requirements.some((r) => r.humanEdited) ||
    nextBrief.exclusions.some((e) => e.humanEdited) ||
    state.notes.trim().length > 0;

  nextBrief.metadata = {
    ...nextBrief.metadata,
    hasHumanEdits: anyHuman,
  };

  const derived = recomputeDerivedBriefState(
    nextBrief,
    state.conflicts,
    state.originalAnalysis.verificationStatus === "Verified"
  );

  const explainableReadiness = computeExplainableReadiness(
    derived.brief,
    state.conflicts,
    state.originalAnalysis.verificationStatus === "Verified",
    countAcceptedClarifications(state.clarificationAnswers)
  );

  return {
    ...state,
    workingBrief: derived.brief,
    readiness: derived.readiness,
    explainableReadiness,
    versions: appendVersionSnapshot(
      state.versions,
      `Restored original requirement (${reqId})`,
      derived.brief,
      state.conflicts,
      state.notes,
      explainableReadiness,
      state.clarificationAnswers
    ),
  };
}

export function addManualRequirementInState(
  state: WorkingBriefState,
  input: { title: string; description: string; category: RequirementCategory }
): WorkingBriefState {
  const title = input.title.trim();
  const description = input.description.trim();
  if (!title || !description) {
    return state;
  }

  const now = new Date().toISOString();
  const newReq: ExtractedRequirement = {
    id: `human-${Date.now()}`,
    title,
    description,
    // Unverified human-added requirements remain Missing (pending evidence)
    status: "Missing",
    category: input.category,
    evidence: [],
    verificationResult: "Not applicable",
    origin: "human-added",
    humanEdited: true,
    editedAt: now,
  };

  const nextBrief: StructuredProjectBrief = {
    ...state.workingBrief,
    requirements: [...state.workingBrief.requirements, newReq],
    metadata: {
      ...state.workingBrief.metadata,
      hasHumanEdits: true,
      lastHumanEditAt: now,
    },
  };

  const derived = recomputeDerivedBriefState(
    nextBrief,
    state.conflicts,
    state.originalAnalysis.verificationStatus === "Verified"
  );

  const explainableReadiness = computeExplainableReadiness(
    derived.brief,
    state.conflicts,
    state.originalAnalysis.verificationStatus === "Verified",
    countAcceptedClarifications(state.clarificationAnswers)
  );

  return {
    ...state,
    workingBrief: derived.brief,
    readiness: derived.readiness,
    explainableReadiness,
    versions: appendVersionSnapshot(
      state.versions,
      `Edited requirement: ${title}`,
      derived.brief,
      state.conflicts,
      state.notes,
      explainableReadiness,
      state.clarificationAnswers
    ),
  };
}

export function removeManualRequirementInState(
  state: WorkingBriefState,
  reqId: string
): WorkingBriefState {
  const target = state.workingBrief.requirements.find((r) => r.id === reqId);
  if (!target || target.origin !== "human-added") {
    return state;
  }

  const nextBrief: StructuredProjectBrief = {
    ...state.workingBrief,
    requirements: state.workingBrief.requirements.filter(
      (r) => r.id !== reqId
    ),
  };

  const derived = recomputeDerivedBriefState(
    nextBrief,
    state.conflicts,
    state.originalAnalysis.verificationStatus === "Verified"
  );

  const explainableReadiness = computeExplainableReadiness(
    derived.brief,
    state.conflicts,
    state.originalAnalysis.verificationStatus === "Verified",
    countAcceptedClarifications(state.clarificationAnswers)
  );

  return {
    ...state,
    workingBrief: derived.brief,
    readiness: derived.readiness,
    explainableReadiness,
    versions: appendVersionSnapshot(
      state.versions,
      `Removed manual requirement: ${target.title}`,
      derived.brief,
      state.conflicts,
      state.notes,
      explainableReadiness,
      state.clarificationAnswers
    ),
  };
}

export function updateBriefOverviewInState(
  state: WorkingBriefState,
  updates: { title: string; summary: string; notes: string }
): WorkingBriefState {
  const now = new Date().toISOString();
  const title = updates.title.trim();
  const summary = updates.summary.trim();
  if (!title || !summary) {
    return state;
  }

  const updatedBrief: StructuredProjectBrief = {
    ...state.workingBrief,
    title,
    summary,
    metadata: {
      ...state.workingBrief.metadata,
      hasHumanEdits: true,
      lastHumanEditAt: now,
    },
  };

  const explainableReadiness = computeExplainableReadiness(
    updatedBrief,
    state.conflicts,
    state.originalAnalysis.verificationStatus === "Verified",
    countAcceptedClarifications(state.clarificationAnswers)
  );

  return {
    ...state,
    notes: updates.notes,
    workingBrief: updatedBrief,
    explainableReadiness,
    versions: appendVersionSnapshot(
      state.versions,
      "Updated brief overview/notes",
      updatedBrief,
      state.conflicts,
      updates.notes,
      explainableReadiness,
      state.clarificationAnswers
    ),
  };
}

export function toggleDeliverableCompletionInState(
  state: WorkingBriefState,
  deliverableId: string
): WorkingBriefState {
  return {
    ...state,
    workingBrief: {
      ...state.workingBrief,
      confirmedDeliverables: state.workingBrief.confirmedDeliverables.map((d) =>
        d.id === deliverableId ? { ...d, completed: !d.completed } : d
      ),
    },
  };
}

export function acceptClarificationInState(
  state: WorkingBriefState,
  questionId: string
): WorkingBriefState {
  const entry = state.clarificationAnswers[questionId];
  if (!entry || !entry.verification) {
    return state;
  }

  const v = entry.verification;

  // Irrelevant or unsupported answers without evidence cannot overwrite requirements
  if (
    v.verificationResult === "Unsupported" ||
    v.verificationResult === "Not applicable" ||
    (!v.resolvesDecision && !v.hasConflict && v.evidence.length === 0)
  ) {
    return {
      ...state,
      clarificationAnswers: {
        ...state.clarificationAnswers,
        [questionId]: {
          ...entry,
          resolutionStatus: "declined",
        },
      },
    };
  }

  // Append unique immutable source document without overwriting earlier clarification sources
  const existingSources = state.workingBrief.clarificationSources ?? [];
  const alreadyStored = existingSources.some(
    (s) => s.sourceId === v.sourceDocument.sourceId
  );
  const nextSources = alreadyStored
    ? existingSources
    : [...existingSources, v.sourceDocument];

  let nextConflicts = [...state.conflicts];
  if (v.hasConflict) {
    nextConflicts = [
      ...nextConflicts.filter((c) => c.id !== `conflict-${questionId}`),
      {
        id: `conflict-${questionId}`,
        category: v.proposedRequirement.category,
        description:
          v.conflictDescription ??
          "Client clarification conflicts with an existing confirmed requirement.",
        quotations: v.evidence.map((e) => e.quotation),
        requirementIds: [v.requirementId],
      },
    ];
  }

  const nextRequirements = state.workingBrief.requirements.map((req) => {
    if (req.id !== v.requirementId) return req;
    // Never convert an explicit exclusion into a positive confirmed deliverable
    if (req.category === "Exclusion" || v.modality === "Excluded") {
      return req;
    }
    if (v.hasConflict) {
      // Preserve both earlier evidence and new conflicting evidence; keep unresolved
      return {
        ...req,
        status: "Unclear" as const,
        evidence: [...req.evidence, ...v.evidence],
        verificationResult: "Ambiguous" as const,
        description: `${req.description} (Conflict: ${v.conflictDescription ?? v.proposedRequirement.description})`,
        origin: "ai-verified" as const,
        humanEdited: false,
      };
    }
    return {
      ...req,
      title: v.proposedRequirement.title,
      description: v.proposedRequirement.description,
      status: v.proposedRequirement.status,
      evidence: v.evidence.length > 0 ? v.evidence : req.evidence,
      verificationResult: v.verificationResult,
      origin: "ai-verified" as const,
      humanEdited: false,
    };
  });

  const reqStatusById = new Map(nextRequirements.map((r) => [r.id, r.status]));
  const nextQuestions =
    v.proposedRequirement.status === "Confirmed" && !v.hasConflict
      ? state.workingBrief.clarificationQuestions.filter((q) => {
          if (q.id === questionId) return false;
          if (
            q.relatedRequirementIds.length > 0 &&
            q.relatedRequirementIds.every(
              (id) => reqStatusById.get(id) === "Confirmed"
            )
          ) {
            return false;
          }
          return true;
        })
      : state.workingBrief.clarificationQuestions;

  const candidateBrief: StructuredProjectBrief = {
    ...state.workingBrief,
    requirements: nextRequirements,
    clarificationSources: nextSources,
    clarificationQuestions: nextQuestions,
  };

  const derived = recomputeDerivedBriefState(
    candidateBrief,
    nextConflicts,
    state.originalAnalysis.verificationStatus === "Verified"
  );

  // Validate against Phase 0/4 multi-source Zod schema
  const validatedBrief = StructuredProjectBriefSchema.parse(derived.brief);

  const nextAnswers: Record<string, ClarificationAnswerEntry> = {
    ...state.clarificationAnswers,
    [questionId]: {
      ...entry,
      resolutionStatus: "accepted",
    },
  };

  const explainableReadiness = computeExplainableReadiness(
    validatedBrief,
    nextConflicts,
    state.originalAnalysis.verificationStatus === "Verified",
    countAcceptedClarifications(nextAnswers)
  );

  return {
    ...state,
    workingBrief: validatedBrief,
    conflicts: nextConflicts,
    readiness: derived.readiness,
    explainableReadiness,
    clarificationAnswers: nextAnswers,
    versions: appendVersionSnapshot(
      state.versions,
      v.hasConflict
        ? `Recorded conflicting clarification for ${v.proposedRequirement.category}`
        : `Accepted clarification: ${v.proposedRequirement.title}`,
      validatedBrief,
      nextConflicts,
      state.notes,
      explainableReadiness,
      nextAnswers
    ),
  };
}

export function declineClarificationInState(
  state: WorkingBriefState,
  questionId: string
): WorkingBriefState {
  const entry = state.clarificationAnswers[questionId];
  if (!entry) return state;

  return {
    ...state,
    clarificationAnswers: {
      ...state.clarificationAnswers,
      [questionId]: {
        ...entry,
        resolutionStatus: "declined",
      },
    },
  };
}

export function resetWorkingBriefInState(
  state: WorkingBriefState
): WorkingBriefState {
  return initWorkingBriefState(state.originalAnalysis);
}

export function saveExplicitRevisionInState(
  state: WorkingBriefState,
  description = "Saved brief revision"
): WorkingBriefState {
  return {
    ...state,
    versions: appendVersionSnapshot(
      state.versions,
      description,
      state.workingBrief,
      state.conflicts,
      state.notes,
      state.explainableReadiness,
      state.clarificationAnswers
    ),
  };
}

export function restoreVersionInState(
  state: WorkingBriefState,
  versionNumber: number
): WorkingBriefState {
  const target = state.versions.find((v) => v.versionNumber === versionNumber);
  if (!target) {
    return state;
  }

  const restoredBrief = structuredClone(target.brief);
  const restoredConflicts = structuredClone(target.conflicts);
  const restoredAnswers = structuredClone(target.clarificationAnswers ?? {});
  const derived = recomputeDerivedBriefState(
    restoredBrief,
    restoredConflicts,
    state.originalAnalysis.verificationStatus === "Verified"
  );
  const explainableReadiness = computeExplainableReadiness(
    derived.brief,
    restoredConflicts,
    state.originalAnalysis.verificationStatus === "Verified",
    countAcceptedClarifications(restoredAnswers)
  );

  return {
    ...state,
    workingBrief: derived.brief,
    conflicts: restoredConflicts,
    notes: target.notes,
    clarificationAnswers: restoredAnswers,
    readiness: derived.readiness,
    explainableReadiness,
    versions: appendVersionSnapshot(
      state.versions,
      `Restored version v${versionNumber}`,
      derived.brief,
      restoredConflicts,
      target.notes,
      explainableReadiness,
      restoredAnswers
    ),
  };
}

export function compareVersionSnapshots(
  older: BriefVersionSnapshot,
  newer: BriefVersionSnapshot
): VersionDiffSummary {
  const olderMap = new Map(older.brief.requirements.map((r) => [r.id, r]));
  const newlyConfirmed: string[] = [];
  const newlyUnclear: string[] = [];

  for (const req of newer.brief.requirements) {
    const prev = olderMap.get(req.id);
    if (req.status === "Confirmed" && prev?.status !== "Confirmed") {
      newlyConfirmed.push(req.title);
    } else if (req.status === "Unclear" && prev?.status !== "Unclear") {
      newlyUnclear.push(req.title);
    }
  }

  const resolvedQuestionsCount = Math.max(
    0,
    older.brief.clarificationQuestions.length -
      newer.brief.clarificationQuestions.length
  );

  const scoreDelta =
    newer.explainableReadiness.readinessScore -
    older.explainableReadiness.readinessScore;

  return {
    fromVersion: older.versionNumber,
    toVersion: newer.versionNumber,
    newlyConfirmed,
    newlyUnclear,
    resolvedQuestionsCount,
    scoreDelta,
  };
}
