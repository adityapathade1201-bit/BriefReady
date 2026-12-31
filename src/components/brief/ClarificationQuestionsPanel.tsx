import { HelpCircle } from "lucide-react";
import type { ClarificationQuestion, QuestionPriority } from "@/types/brief";

interface ClarificationQuestionsPanelProps {
  questions: readonly ClarificationQuestion[];
}

const PRIORITY_GROUPS: ReadonlyArray<{
  priority: QuestionPriority;
  badgeStyle: string;
  description: string;
}> = [
  {
    priority: "Blocking",
    badgeStyle: "bg-red-700 text-white",
    description: "Prevents scope, estimation, scheduling, or implementation.",
  },
  {
    priority: "Important",
    badgeStyle: "bg-amber-700 text-white",
    description: "Materially affects delivery, responsibilities, or acceptance.",
  },
  {
    priority: "Refinement",
    badgeStyle: "bg-[#0b192c] text-white",
    description: "Lower-impact preferences and design details.",
  },
];

export function ClarificationQuestionsPanel({
  questions,
}: ClarificationQuestionsPanelProps) {
  return (
    <section
      aria-labelledby="clarification-questions-heading"
      className="rounded-xl border border-slate-200 bg-white p-5 shadow-xs"
    >
      <div className="mb-4 flex items-center gap-2 border-b border-slate-100 pb-3">
        <HelpCircle className="h-4 w-4 text-teal-700" aria-hidden="true" />
        <h2
          id="clarification-questions-heading"
          className="text-base font-semibold text-[#0b192c]"
        >
          Prioritized Clarification Questions ({questions.length})
        </h2>
      </div>

      {questions.length === 0 ? (
        <p className="text-xs text-slate-600">
          No clarification questions generated.
        </p>
      ) : (
        <div className="space-y-5">
          {PRIORITY_GROUPS.map((group) => {
            const items = questions.filter(
              (q) => q.priority === group.priority
            );
            if (items.length === 0) return null;

            return (
              <div key={group.priority}>
                <div className="mb-2 flex flex-wrap items-center gap-2">
                  <span
                    className={`rounded px-2 py-0.5 text-[11px] font-semibold ${group.badgeStyle}`}
                  >
                    {group.priority} ({items.length})
                  </span>
                  <span className="text-xs text-slate-500">
                    {group.description}
                  </span>
                </div>

                <ul className="space-y-2">
                  {items.map((q) => (
                    <li
                      key={q.id}
                      className="rounded-lg border border-slate-200 bg-slate-50/50 p-3 text-sm"
                    >
                      <p className="font-medium text-[#0b192c]">
                        {q.question}
                      </p>
                      <p className="mt-1 text-xs text-slate-600">
                        {q.rationale}
                      </p>
                    </li>
                  ))}
                </ul>
              </div>
            );
          })}
        </div>
      )}
    </section>
  );
}
