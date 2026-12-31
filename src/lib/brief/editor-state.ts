import { StructuredProjectBriefSchema } from "@/schemas/brief";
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

export interface WorkingBriefState {
  originalRequest: OriginalProjectRequest;
  originalAnalysis: VerifiedAnalyzeSuccessResponse;
  workingBrief: StructuredProjectBrief;
  notes: string;
  clarificationAnswers: Record<string, ClarificationAnswerEntry>;
  conflicts: DetectedConflict[];
  readiness: BriefReadinessSummary;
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

  const updatedBrief: StructuredProjectBrief = {
    ...brief,
    confirmedDeliverables,
    metadata: {
      ...brief.metadata,
      hasHumanEdits: anyHumanEdited,
    },
  };

  const confirmedCount = updatedBrief.requirements.filter(
    (r) => r.status === "Confirmed"
  ).length;
  const unclearCount = updatedBrief.requirements.filter(
    (r) => r.status === "Unclear"
  ).length;
  const missingCount = updatedBrief.requirements.filter(
    (r) => r.status === "Missing"
  ).length;
  const exclusionsCount = updatedBrief.exclusions.length;
  const unresolvedBlockersCount = updatedBrief.clarificationQuestions.filter(
    (q) => q.priority === "Blocking"
  ).length;
  const detectedConflictsCount = conflicts.length;

  const readinessState = !verificationComplete
    ? "Verification incomplete"
    : unresolvedBlockersCount > 0 ||
        detectedConflictsCount > 0 ||
        unclearCount > 0 ||
        missingCount > 0 ||
        confirmedCount === 0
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

  return {
    originalRequest: analysis.originalRequest,
    originalAnalysis: analysis,
    workingBrief,
    notes: "",
    clarificationAnswers,
    conflicts: [...analysis.conflicts],
    readiness: { ...analysis.readiness },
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

  return {
    ...state,
    workingBrief: derived.brief,
    readiness: derived.readiness,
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

  return {
    ...state,
    workingBrief: derived.brief,
    readiness: derived.readiness,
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

  return {
    ...state,
    workingBrief: derived.brief,
    readiness: derived.readiness,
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

  return {
    ...state,
    workingBrief: derived.brief,
    readiness: derived.readiness,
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

  return {
    ...state,
    notes: updates.notes,
    workingBrief: {
      ...state.workingBrief,
      title,
      summary,
      metadata: {
        ...state.workingBrief.metadata,
        hasHumanEdits: true,
        lastHumanEditAt: now,
      },
    },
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
  const existingSources = state.workingBrief.clarificationSources ?? [];
  const nextSources = [
    ...existingSources.filter((s) => s.sourceId !== v.sourceDocument.sourceId),
    v.sourceDocument,
  ];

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
    return {
      ...req,
      title: v.proposedRequirement.title,
      description: v.proposedRequirement.description,
      status: v.hasConflict ? ("Unclear" as const) : v.proposedRequirement.status,
      evidence: v.evidence.length > 0 ? v.evidence : req.evidence,
      verificationResult: v.hasConflict
        ? ("Ambiguous" as const)
        : v.verificationResult,
      origin: "ai-verified" as const,
      humanEdited: false,
    };
  });

  const nextQuestions =
    v.proposedRequirement.status === "Confirmed" && !v.hasConflict
      ? state.workingBrief.clarificationQuestions.filter(
          (q) => q.id !== questionId
        )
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

  return {
    ...state,
    workingBrief: validatedBrief,
    conflicts: nextConflicts,
    readiness: derived.readiness,
    clarificationAnswers: {
      ...state.clarificationAnswers,
      [questionId]: {
        ...entry,
        resolutionStatus: "accepted",
      },
    },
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
