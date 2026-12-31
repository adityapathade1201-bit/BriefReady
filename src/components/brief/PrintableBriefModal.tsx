"use client";

import { useEffect, useRef } from "react";
import { Printer, X } from "lucide-react";
import type { WorkingBriefState } from "@/lib/brief/editor-state";

interface PrintableBriefModalProps {
  state: WorkingBriefState;
  onClose: () => void;
}

export function PrintableBriefModal({
  state,
  onClose,
}: PrintableBriefModalProps) {
  const { workingBrief: brief, notes, explainableReadiness, conflicts } = state;
  const closeButtonRef = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    closeButtonRef.current?.focus();
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        onClose();
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [onClose]);

  const confirmed = brief.requirements.filter((r) => r.status === "Confirmed");
  const unclear = brief.requirements.filter((r) => r.status === "Unclear");
  const missing = brief.requirements.filter((r) => r.status === "Missing");

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Printable Project Brief Preview"
      className="fixed inset-0 z-50 overflow-y-auto bg-slate-900/70 p-4 sm:p-6 print:static print:overflow-visible print:bg-white print:p-0"
    >
      <div className="mx-auto max-w-4xl rounded-xl bg-white shadow-xl print:max-w-none print:rounded-none print:shadow-none">
        {/* Toolbar hidden when printing */}
        <div className="no-print flex flex-wrap items-center justify-between gap-2 border-b border-slate-200 bg-slate-50 px-6 py-3.5 rounded-t-xl">
          <div>
            <span className="text-sm font-semibold text-[#0b192c]">
              Print / Save as PDF Preview
            </span>
            <p className="text-xs text-slate-600">
              Uses your browser&apos;s Print / Save as PDF dialog (A4 layout).
            </p>
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => window.print()}
              className="inline-flex items-center gap-1.5 rounded-lg bg-teal-600 px-3.5 py-1.5 text-xs font-semibold text-white hover:bg-teal-500"
            >
              <Printer className="h-3.5 w-3.5" aria-hidden="true" />
              Print / Save as PDF
            </button>
            <button
              ref={closeButtonRef}
              type="button"
              onClick={onClose}
              aria-label="Close print preview"
              className="inline-flex items-center gap-1 rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-100"
            >
              <X className="h-3.5 w-3.5" aria-hidden="true" />
              Close
            </button>
          </div>
        </div>

        {/* Printable Document */}
        <div className="print-sheet space-y-6 p-8 text-[#0b192c] print:p-0">
          <header className="border-b-2 border-[#0b192c] pb-4">
            <div className="flex flex-wrap items-baseline justify-between gap-2">
              <span className="text-xs font-bold uppercase tracking-wider text-teal-700">
                BriefReady &bull; Evidence-Grounded Project Brief
              </span>
              <span className="text-xs text-slate-600">
                Generated: {new Date(brief.metadata.generatedAt).toLocaleString()}
              </span>
            </div>
            <h1 className="mt-2 text-2xl font-bold">{brief.title}</h1>
            <p className="mt-2 text-sm leading-relaxed text-slate-800">
              {brief.summary}
            </p>
            {notes.trim() && (
              <p className="mt-2 rounded border border-slate-200 bg-slate-50 p-2.5 text-xs text-slate-700">
                <strong>Team Notes:</strong> {notes}
              </p>
            )}
          </header>

          <section className="rounded-lg border border-slate-300 bg-slate-50 p-4 text-xs">
            <div className="font-bold uppercase tracking-wide text-[#0b192c]">
              Project Readiness Assessment: {explainableReadiness.readinessStatus} (
              {explainableReadiness.readinessScore}% structural completeness)
            </div>
            <p className="mt-1 text-slate-700">
              Confirmed: {explainableReadiness.confirmedCount} &bull; Unclear:{" "}
              {explainableReadiness.unclearCount} &bull; Missing:{" "}
              {explainableReadiness.missingCount} &bull; Blockers:{" "}
              {explainableReadiness.unresolvedBlockersCount} &bull; Conflicts:{" "}
              {explainableReadiness.detectedConflictsCount}
            </p>
          </section>

          {conflicts.length > 0 && (
            <section className="rounded-lg border border-amber-400 bg-amber-50 p-4 text-xs">
              <h2 className="font-bold uppercase tracking-wide text-amber-950">
                Conflict Warnings ({conflicts.length})
              </h2>
              <ul className="mt-1.5 list-disc space-y-1 pl-5 text-amber-950">
                {conflicts.map((c) => (
                  <li key={c.id}>
                    <strong>{c.category}:</strong> {c.description}
                  </li>
                ))}
              </ul>
            </section>
          )}

          <section>
            <h2 className="border-b border-slate-200 pb-1 text-sm font-bold uppercase tracking-wide">
              Confirmed Deliverables ({brief.confirmedDeliverables.length})
            </h2>
            {brief.confirmedDeliverables.length === 0 ? (
              <p className="mt-2 text-xs text-slate-600">
                No confirmed deliverables established yet.
              </p>
            ) : (
              <ul className="mt-2 space-y-1 text-sm">
                {brief.confirmedDeliverables.map((d) => (
                  <li key={d.id}>
                    [{d.completed ? "x" : " "}] <strong>{d.title}</strong> (
                    {d.category})
                  </li>
                ))}
              </ul>
            )}
          </section>

          <section>
            <h2 className="border-b border-slate-200 pb-1 text-sm font-bold uppercase tracking-wide">
              Confirmed Requirements ({confirmed.length})
            </h2>
            {confirmed.length === 0 ? (
              <p className="mt-2 text-xs text-slate-600">None confirmed yet.</p>
            ) : (
              <ul className="mt-2 space-y-2 text-xs">
                {confirmed.map((r) => (
                  <li key={r.id} className="break-inside-avoid">
                    <strong>
                      [{r.category}] {r.title}
                    </strong>{" "}
                    ({r.origin}): {r.description}
                    {r.evidence[0] && (
                      <div className="mt-0.5 italic text-slate-600">
                        Source ({r.evidence[0].sourceId}): &ldquo;
                        {r.evidence[0].quotation}&rdquo;
                      </div>
                    )}
                  </li>
                ))}
              </ul>
            )}
          </section>

          <section>
            <h2 className="border-b border-slate-200 pb-1 text-sm font-bold uppercase tracking-wide">
              Explicit Exclusions ({brief.exclusions.length})
            </h2>
            {brief.exclusions.length === 0 ? (
              <p className="mt-2 text-xs text-slate-600">
                No explicit exclusions stated.
              </p>
            ) : (
              <ul className="mt-2 space-y-1 text-xs">
                {brief.exclusions.map((ex) => (
                  <li key={ex.id}>
                    <strong>{ex.title}:</strong> {ex.description}
                  </li>
                ))}
              </ul>
            )}
          </section>

          <section>
            <h2 className="border-b border-slate-200 pb-1 text-sm font-bold uppercase tracking-wide">
              Unclear &amp; Missing Decisions ({unclear.length + missing.length})
            </h2>
            {unclear.length + missing.length === 0 ? (
              <p className="mt-2 text-xs text-slate-600">
                No unresolved decisions.
              </p>
            ) : (
              <ul className="mt-2 space-y-1.5 text-xs">
                {[...unclear, ...missing].map((r) => (
                  <li key={r.id} className="break-inside-avoid">
                    <strong>
                      [{r.status}] {r.title}
                    </strong>{" "}
                    ({r.origin}): {r.description}
                  </li>
                ))}
              </ul>
            )}
          </section>

          <section>
            <h2 className="border-b border-slate-200 pb-1 text-sm font-bold uppercase tracking-wide">
              Client Clarification Questions (
              {brief.clarificationQuestions.length})
            </h2>
            {brief.clarificationQuestions.length === 0 ? (
              <p className="mt-2 text-xs text-slate-600">
                No open questions.
              </p>
            ) : (
              <ul className="mt-2 space-y-1.5 text-xs">
                {brief.clarificationQuestions.map((q) => (
                  <li key={q.id}>
                    <strong>[{q.priority}]</strong> {q.question}
                  </li>
                ))}
              </ul>
            )}
          </section>

          <footer className="border-t border-slate-300 pt-3 text-[11px] text-slate-600">
            <strong>Human Review Disclaimer:</strong> Generated by BriefReady.
            Human review and explicit client sign-off are required before
            treating any requirement as final agreed scope.
          </footer>
        </div>
      </div>
    </div>
  );
}
