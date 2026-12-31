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

const PRIORITY_RANK: Record<QuestionPriority, number> = {
  Blocking: 0,
  Important: 1,
  Refinement: 2,
};

function extractDeadlineMilestoneQualifier(text: string): string | null {
  const lower = text.toLowerCase();
  const numbered = lower.match(/\b(phase|milestone|stage|sprint|release|v)\s*[-_#:]?\s*(\d+)\b/);
  if (numbered) {
    return `${numbered[1]}_${numbered[2]}`;
  }
  const named = lower.match(
    /\b(mvp|alpha|beta|pilot|prototype|soft launch|final launch|production|handoff|design freeze|code freeze)\b/
  );
  if (named) {
    return named[1].replace(/\s+/g, "_");
  }
  return null;
}

function inferDecisionKeyFromText(text: string): string | null {
  const lower = text.toLowerCase();
  if (/\b(deadline|launch date|target date|delivery date|due date|timeframe|timeline|asap|when do you need)\b/.test(lower)) {
    const qualifier = extractDeadlineMilestoneQualifier(lower);
    return qualifier ? `decision:Deadline:${qualifier}` : "decision:Deadline";
  }
  if (/\b(budget|cost|price|pricing|spend)\b/.test(lower)) {
    return "decision:Budget";
  }
  if (/\b(design|visual|style|modern|branding|aesthetic)\b/.test(lower)) {
    return "decision:Design";
  }
  if (/\b(hosting|domain|deployment)\b/.test(lower)) {
    return "decision:Constraint:hosting";
  }
  if (/\b(booking|reservation)\b/.test(lower)) {
    return "decision:Feature:booking";
  }
  return null;
}

function decisionKeyForRequirement(req: ExtractedRequirement): string {
  if (req.category === "Deadline") {
    const qualifier = extractDeadlineMilestoneQualifier(`${req.title} ${req.description}`);
    return qualifier ? `decision:Deadline:${qualifier}` : "decision:Deadline";
  }
  if (req.category === "Budget" || req.category === "Design") {
    return `decision:${req.category}`;
  }
  return inferDecisionKeyFromText(`${req.title} ${req.description}`) ?? `req:${req.id}`;
}

export function buildPrioritizedQuestions(
  classification: ClassificationOutput,
  rawQuestions: readonly RawClarificationQuestion[]
): ClarificationQuestion[] {
  const questionsByKey = new Map<string, ClarificationQuestion>();
  const seenExactText = new Set<string>();

  // Categories that are already completely Confirmed with 0 Unclear/Missing
  const fullyConfirmedDecisionKeys = new Set<string>();
  for (const cat of ["Deadline", "Budget", "Design"] as const) {
    const hasConfirmed = classification.confirmed.some((r) => r.category === cat);
    const hasUnresolved =
      classification.unclear.some((r) => r.category === cat) ||
      classification.missing.some((r) => r.category === cat);
    if (hasConfirmed && !hasUnresolved) {
      fullyConfirmedDecisionKeys.add(`decision:${cat}`);
    }
  }

  const upsertQuestion = (
    decisionKey: string,
    id: string,
    priority: QuestionPriority,
    questionText: string,
    rationale: string,
    relatedRequirementIds: string[]
  ) => {
    const normalizedText = questionText
      .trim()
      .toLowerCase()
      .replace(/[?.!]+$/, "");
    if (!normalizedText) return;

    const existing = questionsByKey.get(decisionKey);
    if (existing) {
      // Merge related requirement IDs and keep highest priority
      const mergedIds = Array.from(
        new Set([...existing.relatedRequirementIds, ...relatedRequirementIds])
      );
      const keepNewPriority =
        PRIORITY_RANK[priority] < PRIORITY_RANK[existing.priority];
      questionsByKey.set(decisionKey, {
        ...existing,
        priority: keepNewPriority ? priority : existing.priority,
        relatedRequirementIds: mergedIds,
      });
      return;
    }

    if (seenExactText.has(normalizedText)) {
      return;
    }
    seenExactText.add(normalizedText);

    questionsByKey.set(decisionKey, {
      id,
      priority,
      question: questionText.trim(),
      rationale: rationale.trim(),
      relatedRequirementIds: Array.from(new Set(relatedRequirementIds)),
    });
  };

  // 1. Conflict questions (always Blocking)
  for (const conflict of classification.conflicts) {
    upsertQuestion(
      `conflict:${conflict.category}`,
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
    upsertQuestion(
      decisionKeyForRequirement(req),
      `q-${req.id}`,
      priority,
      suggested,
      req.description,
      [req.id]
    );
  }

  // 3. Include non-duplicate AI-suggested clarification questions without fabricating links
  if (unresolved.length > 0) {
    rawQuestions.forEach((rawQ, idx) => {
      const inferredKey =
        inferDecisionKeyFromText(rawQ.question) ?? `raw:${idx + 1}`;
      if (fullyConfirmedDecisionKeys.has(inferredKey)) {
        return;
      }
      const matchedReqIds = unresolved
        .filter((req) => decisionKeyForRequirement(req) === inferredKey)
        .map((req) => req.id);
      upsertQuestion(
        inferredKey,
        `q-raw-${idx + 1}`,
        rawQ.priority,
        rawQ.question,
        rawQ.rationale,
        matchedReqIds
      );
    });
  }

  return Array.from(questionsByKey.values())
    .sort((a, b) => PRIORITY_RANK[a.priority] - PRIORITY_RANK[b.priority])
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

  const allPresent = [...classification.confirmed, ...classification.unclear, ...classification.missing];
  const hasMissingCoreCategory =
    allPresent.length > 0 &&
    (["Deliverable", "Feature", "Budget", "Deadline", "Acceptance criteria"] as const).some(
      (cat) => !allPresent.some((r) => r.category === cat)
    );

  let readinessState: ReadinessState;
  if (!verificationComplete) {
    readinessState = "Verification incomplete";
  } else if (
    unresolvedBlockersCount > 0 ||
    detectedConflictsCount > 0 ||
    unclearCount > 0 ||
    missingCount > 0 ||
    confirmedCount === 0 ||
    hasMissingCoreCategory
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
