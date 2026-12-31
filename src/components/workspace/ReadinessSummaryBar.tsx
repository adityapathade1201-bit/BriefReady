import { AlertTriangle, CheckCircle2, HelpCircle, ShieldAlert } from "lucide-react";
import type { BriefReadinessSummary } from "@/types/verification";

interface ReadinessSummaryBarProps {
  readiness: BriefReadinessSummary;
  verificationStatus: "Verified" | "VerificationIncomplete";
  model: string;
  totalDurationMs: number;
}

export function ReadinessSummaryBar({
  readiness,
  verificationStatus,
  model,
  totalDurationMs,
}: ReadinessSummaryBarProps) {
  const isIncomplete = verificationStatus === "VerificationIncomplete";
  const isReadyForReview =
    !isIncomplete && readiness.readinessState === "Ready for human review";

  return (
    <section
      aria-label="Brief readiness summary"
      className="rounded-xl border border-slate-200 bg-[#0b192c] p-4 text-white shadow-xs"
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap items-center gap-2">
          <span
            className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-0.5 text-xs font-semibold ${
              isIncomplete
                ? "bg-amber-500/20 text-amber-200 border border-amber-400/40"
                : isReadyForReview
                  ? "bg-emerald-500/20 text-emerald-200 border border-emerald-400/40"
                  : "bg-teal-500/20 text-teal-200 border border-teal-400/40"
            }`}
          >
            {isIncomplete ? (
              <ShieldAlert className="h-3.5 w-3.5" aria-hidden="true" />
            ) : isReadyForReview ? (
              <CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" />
            ) : (
              <HelpCircle className="h-3.5 w-3.5" aria-hidden="true" />
            )}
            {readiness.readinessState}
          </span>
          <span className="text-xs text-slate-300">
            {verificationStatus === "Verified"
              ? "Semantically verified (human review required)"
              : "Verification incomplete — retry required"}
          </span>
        </div>

        <span className="text-xs text-slate-300">
          {model} &bull; {totalDurationMs}ms
        </span>
      </div>

      <div className="mt-3 grid grid-cols-2 gap-2 sm:grid-cols-5">
        <div className="rounded-lg bg-white/5 px-3 py-2">
          <div className="text-[11px] text-slate-300">Confirmed</div>
          <div className="text-lg font-bold text-emerald-300">
            {readiness.confirmedCount}
          </div>
        </div>
        <div className="rounded-lg bg-white/5 px-3 py-2">
          <div className="text-[11px] text-slate-300">Unclear</div>
          <div className="text-lg font-bold text-amber-300">
            {readiness.unclearCount}
          </div>
        </div>
        <div className="rounded-lg bg-white/5 px-3 py-2">
          <div className="text-[11px] text-slate-300">Missing</div>
          <div className="text-lg font-bold text-red-300">
            {readiness.missingCount}
          </div>
        </div>
        <div className="rounded-lg bg-white/5 px-3 py-2">
          <div className="text-[11px] text-slate-300">Blockers</div>
          <div className="text-lg font-bold text-white">
            {readiness.unresolvedBlockersCount}
          </div>
        </div>
        <div className="col-span-2 rounded-lg bg-white/5 px-3 py-2 sm:col-span-1">
          <div className="flex items-center gap-1 text-[11px] text-slate-300">
            {readiness.detectedConflictsCount > 0 && (
              <AlertTriangle
                className="h-3 w-3 text-amber-300"
                aria-hidden="true"
              />
            )}
            Conflicts
          </div>
          <div className="text-lg font-bold text-white">
            {readiness.detectedConflictsCount}
          </div>
        </div>
      </div>
    </section>
  );
}
