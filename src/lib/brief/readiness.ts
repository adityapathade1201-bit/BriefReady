import type {
  ExtractedRequirement,
  RequirementCategory,
  StructuredProjectBrief,
} from "@/types/brief";
import type { DetectedConflict } from "@/types/verification";

export type CategoryReadinessStatus =
  | "Confirmed"
  | "Needs Clarification"
  | "Missing"
  | "Not Applicable";

export interface CategoryReadinessBreakdown {
  key: string;
  label: string;
  status: CategoryReadinessStatus;
  confirmedCount: number;
  unclearCount: number;
  missingCount: number;
  hasConflict: boolean;
}

export type ExplainableReadinessStatus =
  | "Insufficient information"
  | "Needs clarification"
  | "Ready for human review"
  | "Verification incomplete";

export interface ExplainableReadinessAssessment {
  readinessStatus: ExplainableReadinessStatus;
  readinessScore: number; // 0-100 structural completeness across applicable categories
  applicableCategoriesCount: number;
  confirmedCategoriesCount: number;
  confirmedCount: number;
  unclearCount: number;
  missingCount: number;
  exclusionsCount: number;
  unresolvedBlockersCount: number;
  remainingQuestionsCount: number;
  resolvedClarificationsCount: number;
  detectedConflictsCount: number;
  categories: CategoryReadinessBreakdown[];
  calculationExplanation: string;
}

const CATEGORY_GROUPS: ReadonlyArray<{
  key: string;
  label: string;
  matches: readonly RequirementCategory[];
  coreRequiredWhenScoped: boolean;
}> = [
  {
    key: "deliverables",
    label: "Deliverables",
    matches: ["Deliverable"],
    coreRequiredWhenScoped: true,
  },
  {
    key: "functional",
    label: "Functional Requirements",
    matches: ["Feature"],
    coreRequiredWhenScoped: true,
  },
  {
    key: "design",
    label: "Design Expectations",
    matches: ["Design"],
    coreRequiredWhenScoped: false,
  },
  {
    key: "budget",
    label: "Budget",
    matches: ["Budget"],
    coreRequiredWhenScoped: true,
  },
  {
    key: "timeline",
    label: "Timeline",
    matches: ["Deadline"],
    coreRequiredWhenScoped: true,
  },
  {
    key: "constraints",
    label: "Technical Constraints",
    matches: ["Constraint"],
    coreRequiredWhenScoped: false,
  },
  {
    key: "acceptance",
    label: "Acceptance Criteria",
    matches: ["Acceptance criteria"],
    coreRequiredWhenScoped: true,
  },
  {
    key: "dependencies",
    label: "Responsibilities & Dependencies",
    matches: ["Responsibility", "Other"],
    coreRequiredWhenScoped: false,
  },
];

function deduplicateRequirements(
  requirements: readonly ExtractedRequirement[]
): ExtractedRequirement[] {
  const seen = new Set<string>();
  const unique: ExtractedRequirement[] = [];
  for (const req of requirements) {
    if (!seen.has(req.id)) {
      seen.add(req.id);
      unique.push(req);
    }
  }
  return unique;
}

export function computeExplainableReadiness(
  brief: StructuredProjectBrief,
  conflicts: readonly DetectedConflict[],
  verificationComplete: boolean,
  resolvedClarificationsCount = 0
): ExplainableReadinessAssessment {
  const uniqueReqs = deduplicateRequirements(brief.requirements);

  const confirmedCount = uniqueReqs.filter(
    (r) => r.status === "Confirmed"
  ).length;
  const unclearCount = uniqueReqs.filter((r) => r.status === "Unclear").length;
  const missingCount = uniqueReqs.filter((r) => r.status === "Missing").length;
  const exclusionsCount = brief.exclusions.length;
  const unresolvedBlockersCount = brief.clarificationQuestions.filter(
    (q) => q.priority === "Blocking"
  ).length;
  const remainingQuestionsCount = brief.clarificationQuestions.length;
  const detectedConflictsCount = conflicts.length;

  const categories: CategoryReadinessBreakdown[] = CATEGORY_GROUPS.map(
    (group) => {
      const inGroup = uniqueReqs.filter((r) =>
        group.matches.includes(r.category)
      );
      const groupConfirmed = inGroup.filter(
        (r) => r.status === "Confirmed"
      ).length;
      const groupUnclear = inGroup.filter((r) => r.status === "Unclear").length;
      const groupMissing = inGroup.filter((r) => r.status === "Missing").length;
      const hasConflict = conflicts.some((c) =>
        group.matches.includes(c.category as RequirementCategory) ||
        inGroup.some((r) => c.requirementIds.includes(r.id))
      );

      let status: CategoryReadinessStatus;
      if (inGroup.length === 0) {
        status =
          uniqueReqs.length > 0 && group.coreRequiredWhenScoped
            ? "Missing"
            : "Not Applicable";
      } else if (
        hasConflict ||
        groupUnclear > 0 ||
        (groupConfirmed > 0 && groupMissing > 0)
      ) {
        status = "Needs Clarification";
      } else if (groupMissing > 0 && groupConfirmed === 0) {
        status = "Missing";
      } else {
        status = "Confirmed";
      }

      return {
        key: group.key,
        label: group.label,
        status,
        confirmedCount: groupConfirmed,
        unclearCount: groupUnclear,
        missingCount: groupMissing,
        hasConflict,
      };
    }
  );

  const applicableCategories = categories.filter(
    (c) => c.status !== "Not Applicable"
  );
  const confirmedCategories = applicableCategories.filter(
    (c) => c.status === "Confirmed"
  );

  const readinessScore =
    !verificationComplete || applicableCategories.length === 0
      ? 0
      : Math.round(
          (confirmedCategories.length / applicableCategories.length) * 100
        );

  const hasMissingCoreCategory = categories.some((c) => c.status === "Missing");

  let readinessStatus: ExplainableReadinessStatus;
  if (!verificationComplete) {
    readinessStatus = "Verification incomplete";
  } else if (confirmedCount === 0 || applicableCategories.length === 0) {
    readinessStatus = "Insufficient information";
  } else if (
    unresolvedBlockersCount > 0 ||
    detectedConflictsCount > 0 ||
    unclearCount > 0 ||
    missingCount > 0 ||
    hasMissingCoreCategory
  ) {
    readinessStatus = "Needs clarification";
  } else {
    readinessStatus = "Ready for human review";
  }

  const calculationExplanation = `Score = (${confirmedCategories.length} confirmed / ${applicableCategories.length} applicable categories) × 100 = ${readinessScore}%. Unverified human edits and conflicts do not count as Confirmed. This measures structural brief completeness, not probability of project success.`;

  return {
    readinessStatus,
    readinessScore,
    applicableCategoriesCount: applicableCategories.length,
    confirmedCategoriesCount: confirmedCategories.length,
    confirmedCount,
    unclearCount,
    missingCount,
    exclusionsCount,
    unresolvedBlockersCount,
    remainingQuestionsCount,
    resolvedClarificationsCount,
    detectedConflictsCount,
    categories,
    calculationExplanation,
  };
}
