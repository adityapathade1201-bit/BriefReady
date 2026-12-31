import { ArrowRight, GitCompare } from "lucide-react";
import type { WorkingBriefState } from "@/lib/brief/editor-state";
import { computeExplainableReadiness } from "@/lib/brief/readiness";

interface BriefComparisonViewProps {
  state: WorkingBriefState;
}

export function BriefComparisonView({ state }: BriefComparisonViewProps) {
  const initialBrief = state.originalAnalysis.brief;
  const initialReadiness = computeExplainableReadiness(
    initialBrief,
    state.originalAnalysis.conflicts,
    state.originalAnalysis.verificationStatus === "Verified",
    0
  );

  const currentReadiness = state.explainableReadiness;
  const currentReqs = state.workingBrief.requirements;

  const initialReqMap = new Map(
    initialBrief.requirements.map((r) => [r.id, r])
  );
  const newlyConfirmed = currentReqs.filter(
    (r) =>
      r.status === "Confirmed" &&
      initialReqMap.get(r.id)?.status !== "Confirmed"
  );
  const humanEditedItems = currentReqs.filter((r) => r.humanEdited);
  const resolvedQuestionsCount = Math.max(
    0,
    initialBrief.clarificationQuestions.length -
      state.workingBrief.clarificationQuestions.length
  );

  return (
    <section
      aria-labelledby="comparison-heading"
      className="rounded-xl border border-slate-200 bg-white p-5 shadow-xs"
    >
      <div className="mb-4 flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 pb-3">
        <div className="flex items-center gap-2">
          <GitCompare className="h-4 w-4 text-teal-700" aria-hidden="true" />
          <h2
            id="comparison-heading"
            className="text-base font-semibold text-[#0b192c]"
          >
            Before &amp; After Brief Comparison
          </h2>
        </div>
        <span className="text-xs text-slate-600">
          {resolvedQuestionsCount} question(s) resolved &bull;{" "}
          {humanEditedItems.length} human-edited/added item(s)
        </span>
      </div>

      <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
        {/* Left: Initial State */}
        <div className="rounded-lg border border-slate-200 bg-slate-50/70 p-4 text-xs">
          <div className="mb-2 flex items-center justify-between">
            <span className="font-semibold uppercase tracking-wide text-slate-600">
              Before: Original Request &amp; Initial Analysis
            </span>
            <span className="rounded bg-slate-200 px-2 py-0.5 font-semibold text-slate-800">
              {initialReadiness.readinessScore}% ({initialReadiness.readinessStatus})
            </span>
          </div>

          <p className="mb-3 whitespace-pre-wrap rounded border border-slate-200 bg-white p-2.5 text-slate-700">
            {state.originalRequest.rawText}
          </p>

          <div className="space-y-1 text-slate-700">
            <div>
              <strong>Initial Confirmed:</strong> {initialReadiness.confirmedCount}
            </div>
            <div>
              <strong>Initial Unclear:</strong> {initialReadiness.unclearCount}
            </div>
            <div>
              <strong>Initial Missing:</strong> {initialReadiness.missingCount}
            </div>
            <div>
              <strong>Initial Open Questions:</strong>{" "}
              {initialBrief.clarificationQuestions.length}
            </div>
          </div>
        </div>

        {/* Right: Current Working Brief */}
        <div className="rounded-lg border border-teal-200 bg-teal-50/30 p-4 text-xs">
          <div className="mb-2 flex items-center justify-between">
            <span className="font-semibold uppercase tracking-wide text-teal-900">
              After: Current Working Brief
            </span>
            <span className="rounded bg-teal-700 px-2 py-0.5 font-semibold text-white">
              {currentReadiness.readinessScore}% ({currentReadiness.readinessStatus})
            </span>
          </div>

          <p className="mb-3 rounded border border-teal-200 bg-white p-2.5 text-[#0b192c]">
            {state.workingBrief.summary}
          </p>

          <div className="space-y-1 text-slate-800">
            <div>
              <strong>Current Confirmed:</strong> {currentReadiness.confirmedCount}
            </div>
            <div>
              <strong>Current Unclear:</strong> {currentReadiness.unclearCount}
            </div>
            <div>
              <strong>Current Missing:</strong> {currentReadiness.missingCount}
            </div>
            <div>
              <strong>Remaining Open Questions:</strong>{" "}
              {state.workingBrief.clarificationQuestions.length}
            </div>
          </div>

          {newlyConfirmed.length > 0 && (
            <div className="mt-3 border-t border-teal-200 pt-2">
              <div className="font-semibold text-emerald-900">
                Resolved &amp; Confirmed Since Initial Analysis:
              </div>
              <ul className="mt-1 space-y-0.5 text-emerald-900">
                {newlyConfirmed.map((item) => (
                  <li key={item.id} className="flex items-center gap-1">
                    <ArrowRight className="h-3 w-3 shrink-0" aria-hidden="true" />
                    <span>{item.title}</span>
                  </li>
                ))}
              </ul>
            </div>
          )}
        </div>
      </div>
    </section>
  );
}
