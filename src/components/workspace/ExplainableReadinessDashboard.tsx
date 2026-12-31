import {
  AlertTriangle,
  CheckCircle2,
  HelpCircle,
  Info,
  ShieldAlert,
} from "lucide-react";
import type {
  CategoryReadinessStatus,
  ExplainableReadinessAssessment,
} from "@/lib/brief/readiness";

interface ExplainableReadinessDashboardProps {
  assessment: ExplainableReadinessAssessment;
  model: string;
  totalDurationMs: number;
}

function getCategoryBadgeStyle(status: CategoryReadinessStatus): string {
  switch (status) {
    case "Confirmed":
      return "border-emerald-400/40 bg-emerald-500/20 text-emerald-200";
    case "Needs Clarification":
      return "border-amber-400/40 bg-amber-500/20 text-amber-200";
    case "Missing":
      return "border-red-400/40 bg-red-500/20 text-red-200";
    case "Not Applicable":
    default:
      return "border-slate-500/40 bg-slate-700/40 text-slate-300";
  }
}

export function ExplainableReadinessDashboard({
  assessment,
  model,
  totalDurationMs,
}: ExplainableReadinessDashboardProps) {
  const isIncomplete =
    assessment.readinessStatus === "Verification incomplete";
  const isReady = assessment.readinessStatus === "Ready for human review";

  return (
    <section
      aria-labelledby="readiness-dashboard-heading"
      className="rounded-xl border border-slate-200 bg-[#0b192c] p-5 text-white shadow-xs"
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap items-center gap-2">
          <h2 id="readiness-dashboard-heading" className="sr-only">
            Explainable Project Readiness Dashboard
          </h2>
          <span
            className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-0.5 text-xs font-semibold ${
              isIncomplete
                ? "border-amber-400/40 bg-amber-500/20 text-amber-200"
                : isReady
                  ? "border-emerald-400/40 bg-emerald-500/20 text-emerald-200"
                  : "border-teal-400/40 bg-teal-500/20 text-teal-200"
            }`}
          >
            {isIncomplete ? (
              <ShieldAlert className="h-3.5 w-3.5" aria-hidden="true" />
            ) : isReady ? (
              <CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" />
            ) : (
              <HelpCircle className="h-3.5 w-3.5" aria-hidden="true" />
            )}
            {assessment.readinessStatus}
          </span>
          <span className="text-xs font-semibold text-teal-300">
            Structural Completeness: {assessment.readinessScore}%
          </span>
        </div>

        <span className="text-xs text-slate-300">
          {model} &bull; {totalDurationMs}ms
        </span>
      </div>

      {/* Top Metrics */}
      <div className="mt-4 grid grid-cols-2 gap-2 sm:grid-cols-6">
        <div className="rounded-lg bg-white/5 px-3 py-2">
          <div className="text-[11px] text-slate-300">Confirmed</div>
          <div className="text-lg font-bold text-emerald-300">
            {assessment.confirmedCount}
          </div>
        </div>
        <div className="rounded-lg bg-white/5 px-3 py-2">
          <div className="text-[11px] text-slate-300">Unclear</div>
          <div className="text-lg font-bold text-amber-300">
            {assessment.unclearCount}
          </div>
        </div>
        <div className="rounded-lg bg-white/5 px-3 py-2">
          <div className="text-[11px] text-slate-300">Missing</div>
          <div className="text-lg font-bold text-red-300">
            {assessment.missingCount}
          </div>
        </div>
        <div className="rounded-lg bg-white/5 px-3 py-2">
          <div className="text-[11px] text-slate-300">Blockers</div>
          <div className="text-lg font-bold text-white">
            {assessment.unresolvedBlockersCount}
          </div>
        </div>
        <div className="rounded-lg bg-white/5 px-3 py-2">
          <div className="text-[11px] text-slate-300">Resolved</div>
          <div className="text-lg font-bold text-teal-300">
            {assessment.resolvedClarificationsCount}
          </div>
        </div>
        <div className="rounded-lg bg-white/5 px-3 py-2">
          <div className="flex items-center gap-1 text-[11px] text-slate-300">
            {assessment.detectedConflictsCount > 0 && (
              <AlertTriangle
                className="h-3 w-3 text-amber-300"
                aria-hidden="true"
              />
            )}
            Conflicts
          </div>
          <div className="text-lg font-bold text-white">
            {assessment.detectedConflictsCount}
          </div>
        </div>
      </div>

      {/* Category Breakdown */}
      <div className="mt-4">
        <div className="mb-2 text-[11px] font-semibold uppercase tracking-wide text-slate-300">
          Category Breakdown ({assessment.confirmedCategoriesCount}/
          {assessment.applicableCategoriesCount} applicable categories confirmed)
        </div>
        <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
          {assessment.categories.map((cat) => (
            <div
              key={cat.key}
              className="flex items-center justify-between gap-2 rounded-lg border border-white/10 bg-white/5 px-3 py-2 text-xs"
            >
              <span className="font-medium text-slate-100">{cat.label}</span>
              <span
                className={`rounded-full border px-2 py-0.5 text-[11px] font-semibold ${getCategoryBadgeStyle(
                  cat.status
                )}`}
              >
                {cat.status}
              </span>
            </div>
          ))}
        </div>
      </div>

      {/* Calculation Explanation */}
      <p className="mt-3 flex items-start gap-1.5 text-[11px] leading-relaxed text-slate-300">
        <Info className="mt-0.5 h-3.5 w-3.5 shrink-0 text-teal-300" aria-hidden="true" />
        <span>{assessment.calculationExplanation}</span>
      </p>
    </section>
  );
}
