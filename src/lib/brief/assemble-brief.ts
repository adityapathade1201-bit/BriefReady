import { StructuredProjectBriefSchema } from "@/schemas/brief";
import type {
  ClarificationQuestion,
  ConfirmedDeliverableItem,
  ExtractedRequirement,
  OriginalProjectRequest,
  QuestionPriority,
  RequirementCategory,
  StructuredProjectBrief,
} from "@/types/brief";
import type { RawClarificationQuestion } from "@/types/extraction";
import type {
  BriefReadinessSummary,
  DetectedConflict,
  ReadinessState,
} from "@/types/verification";
import type { ClassificationOutput } from "@/lib/brief/classify-requirements";

const DELIVERABLE_CATEGORIES = new Set<RequirementCategory>([
  "Deliverable",
  "Feature",
  "Design",
  "Acceptance criteria",
  "Other",
]);

const MAX_QUESTIONS = 8;

function determineQuestionPriority(
  category: RequirementCategory,
  isConflict: boolean
): QuestionPriority {
  if (
    isConflict ||
    category === "Deadline" ||
    category === "Budget" ||
    category === "Deliverable" ||
    category === "Constraint"
  ) {
    return "Blocking";
  }

  if (
    category === "Feature" ||
    category === "Responsibility" ||
    category === "Acceptance criteria" ||
    category === "Exclusion"
  ) {
    return "Important";
  }

  return "Refinement";
}

function buildPrioritizedQuestions(
  classification: ClassificationOutput,
  rawQuestions: readonly RawClarificationQuestion[]
): ClarificationQuestion[] {
  const questions: ClarificationQuestion[] = [];
  const seenNormalized = new Set<string>();

  const addQuestion = (
    id: string,
    priority: QuestionPriority,
    questionText: string,
    rationale: string,
    relatedRequirementIds: string[]
  ) => {
    const key = questionText.trim().toLowerCase().replace(/[?.!]+$/, "");
    if (!key || seenNormalized.has(key)) {
      return;
    }
    seenNormalized.add(key);
    questions.push({
      id,
      priority,
      question: questionText.trim(),
      rationale: rationale.trim(),
      relatedRequirementIds,
    });
  };

  // 1. Conflict questions (always Blocking)
  for (const conflict of classification.conflicts) {
    addQuestion(
      `q-${conflict.id}`,
      "Blocking",
      `Please confirm which ${conflict.category.toLowerCase()} applies: ${conflict.quotations.map((q) => `"${q}"`).join(" vs. ")}?`,
      conflict.description,
      conflict.requirementIds
    );
  }

  // 2. Unresolved (Unclear + Missing) requirement questions
  const unresolved: ExtractedRequirement[] = [
    ...classification.unclear,
    ...classification.missing,
  ];
  for (const req of unresolved) {
    const suggested =
      classification.suggestedQuestionsByReqId.get(req.id) ??
      `Please clarify the exact expectations for: ${req.title}.`;
    const isConflict = classification.conflicts.some((c) =>
      c.requirementIds.includes(req.id)
    );
    const priority = determineQuestionPriority(req.category, isConflict);
    addQuestion(`q-${req.id}`, priority, suggested, req.description, [req.id]);
  }

  // 3. Include any non-duplicate AI-suggested clarification questions linked to unresolved items
  if (unresolved.length > 0) {
    rawQuestions.forEach((rawQ, idx) => {
      addQuestion(
        `q-raw-${idx + 1}`,
        rawQ.priority,
        rawQ.question,
        rawQ.rationale,
        [unresolved[0].id]
      );
    });
  }

  const priorityRank: Record<QuestionPriority, number> = {
    Blocking: 0,
    Important: 1,
    Refinement: 2,
  };

  return questions
    .sort((a, b) => priorityRank[a.priority] - priorityRank[b.priority])
    .slice(0, MAX_QUESTIONS);
}

export function buildReadinessSummary(
  classification: ClassificationOutput,
  questions: readonly ClarificationQuestion[],
  verificationComplete: boolean
): BriefReadinessSummary {
  const confirmedCount = classification.confirmed.length;
  const unclearCount = classification.unclear.length;
  const missingCount = classification.missing.length;
  const unsupportedCount = classification.unsupported.length;
  const detectedConflictsCount = classification.conflicts.length;
  const exclusionsCount = classification.exclusions.length;

  const unresolvedBlockersCount = questions.filter(
    (q) => q.priority === "Blocking"
  ).length;

  let readinessState: ReadinessState;
  if (!verificationComplete) {
    readinessState = "Verification incomplete";
  } else if (
    unresolvedBlockersCount > 0 ||
    detectedConflictsCount > 0 ||
    unclearCount > 0 ||
    missingCount > 0 ||
    confirmedCount === 0
  ) {
    readinessState = "Needs clarification";
  } else {
    readinessState = "Ready for human review";
  }

  return {
    readinessState,
    confirmedCount,
    unclearCount,
    missingCount,
    unsupportedCount,
    unresolvedBlockersCount,
    detectedConflictsCount,
    exclusionsCount,
  };
}

export interface AssembleBriefOptions {
  projectObjective: string;
  originalRequest: OriginalProjectRequest;
  classification: ClassificationOutput;
  rawQuestions: readonly RawClarificationQuestion[];
  model: string;
  verificationComplete: boolean;
}

export function assembleVerifiedBrief(options: AssembleBriefOptions): {
  brief: StructuredProjectBrief;
  questions: ClarificationQuestion[];
  readiness: BriefReadinessSummary;
  conflicts: DetectedConflict[];
} {
  const {
    projectObjective,
    originalRequest,
    classification,
    rawQuestions,
    model,
    verificationComplete,
  } = options;

  const questions = buildPrioritizedQuestions(classification, rawQuestions);
  const readiness = buildReadinessSummary(
    classification,
    questions,
    verificationComplete
  );

  // Confirmed deliverables strictly exclude Exclusions, Constraints, Optional, Conditional, Unclear, Missing, Unsupported
  const confirmedDeliverables: ConfirmedDeliverableItem[] =
    classification.confirmed
      .filter((req) => DELIVERABLE_CATEGORIES.has(req.category))
      .map((req, idx) => ({
        id: `deliv-${idx + 1}`,
        requirementId: req.id,
        title: req.title,
        category: req.category,
        completed: false,
      }));

  const allRequirements: ExtractedRequirement[] = [
    ...classification.confirmed,
    ...classification.unclear,
    ...classification.missing,
  ];

  const hasConfirmedScope = classification.confirmed.length > 0;
  const safeObjective =
    projectObjective.trim().toLowerCase() === "unspecified" || !hasConfirmedScope
      ? "To be confirmed — no verified project objective established yet."
      : projectObjective;

  const summaryParts = [
    `${classification.confirmed.length} confirmed requirement(s)`,
    `${classification.unclear.length} unclear`,
    `${classification.missing.length} missing`,
    `${classification.exclusions.length} exclusion(s)`,
  ];

  const rawBrief: StructuredProjectBrief = {
    title: hasConfirmedScope
      ? "Verified Project Brief (Draft for Human Review)"
      : "Project Brief — Clarification Required",
    summary: `${safeObjective} (${summaryParts.join(", ")}.)`,
    originalRequest,
    requirements: allRequirements,
    confirmedDeliverables,
    exclusions: classification.exclusions,
    clarificationQuestions: questions,
    metadata: {
      generatedAt: new Date().toISOString(),
      model,
      hasHumanEdits: false,
    },
  };

  // Enforce all Phase 0 StructuredProjectBrief invariants
  const brief = StructuredProjectBriefSchema.parse(rawBrief);

  return {
    brief,
    questions,
    readiness,
    conflicts: classification.conflicts,
  };
}
