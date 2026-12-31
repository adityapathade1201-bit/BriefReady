import { AlertTriangle } from "lucide-react";
import type { ClarificationQuestion } from "@/types/brief";
import type { DetectedConflict } from "@/types/verification";

interface ConflictInspectorProps {
  conflicts: readonly DetectedConflict[];
  questions: readonly ClarificationQuestion[];
}

export function ConflictInspector({
  conflicts,
  questions,
}: ConflictInspectorProps) {
  if (conflicts.length === 0) {
    return null;
  }

  return (
    <section
      aria-labelledby="conflicts-heading"
      className="rounded-xl border border-amber-300 bg-amber-50 p-5 shadow-xs"
    >
      <div className="mb-3 flex items-center gap-2">
        <AlertTriangle className="h-5 w-5 text-amber-700" aria-hidden="true" />
        <h2
          id="conflicts-heading"
          className="text-sm font-semibold text-amber-950"
        >
          Detected Contradictions ({conflicts.length})
        </h2>
      </div>
      <p className="mb-3 text-xs text-amber-900">
        Conflicting statements cannot be confirmed automatically. Client
        clarification is required before committing scope.
      </p>

      <div className="space-y-3">
        {conflicts.map((conflict) => {
          const linkedQuestion = questions.find((q) =>
            conflict.requirementIds.some((id) =>
              q.relatedRequirementIds.includes(id)
            )
          );

          return (
            <article
              key={conflict.id}
              className="rounded-lg border border-amber-300 bg-white p-3.5 text-sm"
            >
              <div className="font-semibold text-[#0b192c]">
                {conflict.category} Conflict
              </div>
              <p className="mt-1 text-xs text-slate-700">
                {conflict.description}
              </p>

              {conflict.quotations.length > 0 && (
                <ul className="mt-2 space-y-1">
                  {conflict.quotations.map((quote, idx) => (
                    <li
                      key={`${conflict.id}-q-${idx}`}
                      className="rounded border border-amber-200 bg-amber-50/60 px-2.5 py-1 text-xs text-amber-950"
                    >
                      &ldquo;{quote}&rdquo;
                    </li>
                  ))}
                </ul>
              )}

              {linkedQuestion && (
                <div className="mt-2.5 border-t border-slate-100 pt-2 text-xs">
                  <span className="font-semibold text-[#0b192c]">
                    Clarification Question ({linkedQuestion.priority}):
                  </span>{" "}
                  <span className="text-slate-700">
                    {linkedQuestion.question}
                  </span>
                </div>
              )}
            </article>
          );
        })}
      </div>
    </section>
  );
}
