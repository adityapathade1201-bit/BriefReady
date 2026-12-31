import { Ban, CheckCircle2, FileText, Lock } from "lucide-react";
import type { StructuredProjectBrief } from "@/types/brief";

interface BriefPreviewPanelProps {
  brief: StructuredProjectBrief;
}

export function BriefPreviewPanel({ brief }: BriefPreviewPanelProps) {
  const confirmedFunctional = brief.requirements.filter(
    (r) =>
      r.status === "Confirmed" &&
      (r.category === "Deliverable" ||
        r.category === "Feature" ||
        r.category === "Design" ||
        r.category === "Acceptance criteria" ||
        r.category === "Other")
  );
  const confirmedConstraints = brief.requirements.filter(
    (r) =>
      r.status === "Confirmed" &&
      (r.category === "Constraint" ||
        r.category === "Deadline" ||
        r.category === "Budget" ||
        r.category === "Responsibility")
  );
  const pendingDecisions = brief.requirements.filter(
    (r) => r.status === "Unclear" || r.status === "Missing"
  );
  const blockers = brief.clarificationQuestions.filter(
    (q) => q.priority === "Blocking"
  );

  return (
    <section
      aria-labelledby="brief-preview-heading"
      className="rounded-xl border border-slate-200 bg-white p-5 shadow-xs"
    >
      <div className="mb-4 flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 pb-3">
        <div className="flex items-center gap-2">
          <FileText className="h-4 w-4 text-teal-700" aria-hidden="true" />
          <h2
            id="brief-preview-heading"
            className="text-base font-semibold text-[#0b192c]"
          >
            Project Brief Preview
          </h2>
        </div>
        <span className="inline-flex items-center gap-1 rounded-full border border-slate-200 bg-slate-50 px-2.5 py-0.5 text-[11px] font-medium text-slate-600">
          <Lock className="h-3 w-3" aria-hidden="true" />
          Read-only preview (editing in Phase 4)
        </span>
      </div>

      <div className="space-y-5 text-sm">
        <div>
          <h3 className="text-xs font-semibold uppercase tracking-wide text-slate-500">
            Project Objective
          </h3>
          <p className="mt-1 text-slate-800">{brief.summary}</p>
        </div>

        <div>
          <h3 className="text-xs font-semibold uppercase tracking-wide text-slate-500">
            Confirmed Deliverables ({brief.confirmedDeliverables.length})
          </h3>
          {brief.confirmedDeliverables.length === 0 ? (
            <p className="mt-1 text-xs text-slate-500">
              No confirmed deliverables established yet.
            </p>
          ) : (
            <ul className="mt-2 space-y-1.5">
              {brief.confirmedDeliverables.map((d) => (
                <li
                  key={d.id}
                  className="flex items-center justify-between rounded-md border border-emerald-200 bg-emerald-50/60 px-3 py-2 text-emerald-950"
                >
                  <span className="flex items-center gap-2 font-medium">
                    <CheckCircle2
                      className="h-4 w-4 text-emerald-700"
                      aria-hidden="true"
                    />
                    {d.title}
                  </span>
                  <span className="text-xs text-emerald-800">{d.category}</span>
                </li>
              ))}
            </ul>
          )}
        </div>

        <div>
          <h3 className="text-xs font-semibold uppercase tracking-wide text-slate-500">
            Functional &amp; Scope Requirements ({confirmedFunctional.length})
          </h3>
          {confirmedFunctional.length === 0 ? (
            <p className="mt-1 text-xs text-slate-500">
              None confirmed yet.
            </p>
          ) : (
            <ul className="mt-1.5 list-disc space-y-1 pl-5 text-slate-700">
              {confirmedFunctional.map((r) => (
                <li key={r.id}>
                  <span className="font-medium text-[#0b192c]">{r.title}:</span>{" "}
                  {r.description}
                </li>
              ))}
            </ul>
          )}
        </div>

        <div>
          <h3 className="text-xs font-semibold uppercase tracking-wide text-slate-500">
            Confirmed Constraints &amp; Terms ({confirmedConstraints.length})
          </h3>
          {confirmedConstraints.length === 0 ? (
            <p className="mt-1 text-xs text-slate-500">
              No confirmed constraints, budget, or deadlines.
            </p>
          ) : (
            <ul className="mt-1.5 list-disc space-y-1 pl-5 text-slate-700">
              {confirmedConstraints.map((r) => (
                <li key={r.id}>
                  <span className="font-medium text-[#0b192c]">
                    [{r.category}] {r.title}:
                  </span>{" "}
                  {r.description}
                </li>
              ))}
            </ul>
          )}
        </div>

        <div>
          <h3 className="text-xs font-semibold uppercase tracking-wide text-slate-500">
            Explicit Scope Exclusions ({brief.exclusions.length})
          </h3>
          {brief.exclusions.length === 0 ? (
            <p className="mt-1 text-xs text-slate-500">
              No explicit exclusions stated.
            </p>
          ) : (
            <ul className="mt-1.5 space-y-1.5">
              {brief.exclusions.map((ex) => (
                <li
                  key={ex.id}
                  className="flex items-start gap-2 rounded-md border border-slate-200 bg-slate-100 px-3 py-2 text-xs text-slate-800"
                >
                  <Ban
                    className="mt-0.5 h-3.5 w-3.5 shrink-0 text-slate-600"
                    aria-hidden="true"
                  />
                  <span>
                    <strong>{ex.title}:</strong> {ex.description}
                  </span>
                </li>
              ))}
            </ul>
          )}
        </div>

        <div>
          <h3 className="text-xs font-semibold uppercase tracking-wide text-slate-500">
            Pending Decisions ({pendingDecisions.length})
          </h3>
          {pendingDecisions.length === 0 ? (
            <p className="mt-1 text-xs text-slate-500">
              No pending decisions.
            </p>
          ) : (
            <ul className="mt-1.5 list-disc space-y-1 pl-5 text-xs text-slate-700">
              {pendingDecisions.map((p) => (
                <li key={p.id}>
                  <span className="font-semibold text-[#0b192c]">
                    [{p.status}] {p.title}:
                  </span>{" "}
                  {p.description}
                </li>
              ))}
            </ul>
          )}
        </div>

        {blockers.length > 0 && (
          <div>
            <h3 className="text-xs font-semibold uppercase tracking-wide text-red-700">
              Known Blockers ({blockers.length})
            </h3>
            <ul className="mt-1.5 list-disc space-y-1 pl-5 text-xs text-red-900">
              {blockers.map((b) => (
                <li key={b.id}>{b.question}</li>
              ))}
            </ul>
          </div>
        )}
      </div>
    </section>
  );
}
