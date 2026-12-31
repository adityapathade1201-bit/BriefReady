"use client";

import { useState } from "react";
import {
  AlertCircle,
  AlertTriangle,
  Check,
  CheckCircle2,
  Copy,
  HelpCircle,
  Loader2,
  RefreshCw,
  ShieldCheck,
} from "lucide-react";
import type {
  ClarificationAnswerEntry,
  WorkingBriefState,
} from "@/lib/brief/editor-state";
import { formatQuestionsForClient } from "@/lib/brief/export-brief";
import type { QuestionPriority } from "@/types/brief";

interface ClarificationQuestionsPanelProps {
  state: WorkingBriefState;
  onChangeAnswer: (questionId: string, answerText: string) => void;
  onVerifyAnswer: (questionId: string) => void;
  onAcceptProposal: (questionId: string) => void;
  onDeclineProposal: (questionId: string) => void;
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
  state,
  onChangeAnswer,
  onVerifyAnswer,
  onAcceptProposal,
  onDeclineProposal,
}: ClarificationQuestionsPanelProps) {
  const questions = state.workingBrief.clarificationQuestions;
  const [copyStatus, setCopyStatus] = useState<string | null>(null);
  const [fallbackText, setFallbackText] = useState<string | null>(null);

  async function handleCopyQuestions() {
    setCopyStatus(null);
    setFallbackText(null);
    const content = formatQuestionsForClient(state);
    try {
      if (!navigator?.clipboard?.writeText) {
        throw new Error("Clipboard unavailable");
      }
      await navigator.clipboard.writeText(content);
      setCopyStatus("Questions copied!");
      setTimeout(() => setCopyStatus(null), 2500);
    } catch {
      setFallbackText(content);
    }
  }

  return (
    <section
      aria-labelledby="clarification-questions-heading"
      className="rounded-xl border border-slate-200 bg-white p-5 shadow-xs"
    >
      <div className="mb-4 flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 pb-3">
        <div className="flex items-center gap-2">
          <HelpCircle className="h-4 w-4 text-teal-700" aria-hidden="true" />
          <h2
            id="clarification-questions-heading"
            className="text-base font-semibold text-[#0b192c]"
          >
            Client Clarification Loop ({questions.length})
          </h2>
        </div>

        <div className="flex items-center gap-2">
          {copyStatus && (
            <span
              role="status"
              className="inline-flex items-center gap-1 text-xs font-semibold text-emerald-700"
            >
              <Check className="h-3.5 w-3.5" aria-hidden="true" />
              {copyStatus}
            </span>
          )}
          <button
            type="button"
            onClick={() => void handleCopyQuestions()}
            className="inline-flex items-center gap-1.5 rounded-md border border-slate-300 bg-white px-2.5 py-1 text-xs font-medium text-[#0b192c] hover:bg-slate-50"
          >
            <Copy className="h-3.5 w-3.5" aria-hidden="true" />
            Copy Questions
          </button>
        </div>
      </div>

      {fallbackText !== null && (
        <div className="mb-4 rounded-lg border border-amber-300 bg-amber-50 p-3 text-xs">
          <div className="mb-1 flex items-center justify-between">
            <span className="font-semibold text-amber-950">
              Clipboard unavailable — copy questions below:
            </span>
            <button
              type="button"
              onClick={() => setFallbackText(null)}
              className="rounded border border-amber-400 bg-white px-2 py-0.5 font-medium text-amber-950"
            >
              Close
            </button>
          </div>
          <textarea
            readOnly
            rows={4}
            value={fallbackText}
            aria-label="Manual copy fallback for client questions"
            className="w-full rounded border border-amber-300 bg-white p-2 font-mono text-xs text-[#0b192c]"
          />
        </div>
      )}

      {questions.length === 0 ? (
        <p className="text-xs text-slate-600">
          All clarification questions have been resolved or no open questions
          remain.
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

                <ul className="space-y-3">
                  {items.map((q) => {
                    const entry: ClarificationAnswerEntry =
                      state.clarificationAnswers[q.id] ?? {
                        questionId: q.id,
                        requirementId: q.relatedRequirementIds[0] ?? q.id,
                        answerText: "",
                        isVerifying: false,
                        error: null,
                        verification: null,
                        resolutionStatus: "idle",
                      };

                    const canVerify =
                      !entry.isVerifying && entry.answerText.trim().length > 0;

                    return (
                      <li
                        key={q.id}
                        className="rounded-lg border border-slate-200 bg-slate-50/50 p-3.5 text-sm"
                      >
                        <p className="font-medium text-[#0b192c]">
                          {q.question}
                        </p>
                        <p className="mt-1 text-xs text-slate-600">
                          {q.rationale}
                        </p>

                        <div className="mt-3 space-y-2 border-t border-slate-200 pt-3">
                          <label
                            htmlFor={`clarify-input-${q.id}`}
                            className="block text-xs font-medium text-slate-700"
                          >
                            Client Clarification Answer
                          </label>
                          <div className="flex flex-col gap-2 sm:flex-row">
                            <input
                              id={`clarify-input-${q.id}`}
                              type="text"
                              value={entry.answerText}
                              disabled={entry.isVerifying}
                              onChange={(e) =>
                                onChangeAnswer(q.id, e.target.value)
                              }
                              placeholder="Enter the client's response..."
                              className="flex-1 rounded-md border border-slate-300 bg-white px-3 py-1.5 text-xs text-[#0b192c] disabled:opacity-60"
                            />
                            <button
                              type="button"
                              disabled={!canVerify}
                              onClick={() => onVerifyAnswer(q.id)}
                              className="inline-flex shrink-0 items-center justify-center gap-1.5 rounded-md bg-teal-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-teal-500 disabled:cursor-not-allowed disabled:bg-slate-200 disabled:text-slate-500"
                            >
                              {entry.isVerifying ? (
                                <>
                                  <Loader2
                                    className="h-3.5 w-3.5 animate-spin"
                                    aria-hidden="true"
                                  />
                                  Verifying...
                                </>
                              ) : (
                                <>
                                  <ShieldCheck
                                    className="h-3.5 w-3.5"
                                    aria-hidden="true"
                                  />
                                  Verify Answer
                                </>
                              )}
                            </button>
                          </div>

                          {entry.error && (
                            <div
                              role="alert"
                              className="flex items-center justify-between gap-2 rounded border border-red-200 bg-red-50 px-2.5 py-1.5 text-xs text-red-900"
                            >
                              <span className="flex items-center gap-1.5">
                                <AlertCircle
                                  className="h-3.5 w-3.5 shrink-0"
                                  aria-hidden="true"
                                />
                                {entry.error}
                              </span>
                              <button
                                type="button"
                                onClick={() => onVerifyAnswer(q.id)}
                                className="inline-flex items-center gap-1 rounded border border-red-300 bg-white px-2 py-0.5 font-semibold text-red-800"
                              >
                                <RefreshCw className="h-3 w-3" aria-hidden="true" />
                                Retry
                              </button>
                            </div>
                          )}

                          {entry.verification &&
                            entry.resolutionStatus === "proposed" && (
                              <div
                                className={`rounded-lg border p-3 text-xs ${
                                  entry.verification.hasConflict
                                    ? "border-amber-300 bg-amber-50 text-amber-950"
                                    : "border-teal-300 bg-teal-50 text-teal-950"
                                }`}
                              >
                                <div className="flex flex-wrap items-center justify-between gap-2 font-semibold">
                                  <span className="flex items-center gap-1.5">
                                    {entry.verification.hasConflict ? (
                                      <AlertTriangle
                                        className="h-4 w-4 text-amber-700"
                                        aria-hidden="true"
                                      />
                                    ) : (
                                      <CheckCircle2
                                        className="h-4 w-4 text-teal-700"
                                        aria-hidden="true"
                                      />
                                    )}
                                    Proposed Update:{" "}
                                    {
                                      entry.verification.proposedRequirement
                                        .status
                                    }
                                  </span>
                                  <span>
                                    Verification:{" "}
                                    {entry.verification.verificationResult}
                                  </span>
                                </div>

                                <p className="mt-1 font-medium">
                                  {entry.verification.proposedRequirement.title}:{" "}
                                  {
                                    entry.verification.proposedRequirement
                                      .description
                                  }
                                </p>

                                {entry.verification.hasConflict && (
                                  <p className="mt-1 font-semibold text-amber-900">
                                    Conflict:{" "}
                                    {entry.verification.conflictDescription}
                                  </p>
                                )}

                                {entry.verification.evidence.length > 0 && (
                                  <p className="mt-1 font-mono text-[11px]">
                                    Quote: &ldquo;
                                    {entry.verification.evidence[0].quotation}
                                    &rdquo; [
                                    {entry.verification.evidence[0].startOffset}
                                    ..
                                    {entry.verification.evidence[0].endOffset}]
                                  </p>
                                )}

                                <div className="mt-2.5 flex items-center gap-2">
                                  <button
                                    type="button"
                                    onClick={() => onAcceptProposal(q.id)}
                                    className="rounded bg-[#0b192c] px-2.5 py-1 font-semibold text-white hover:bg-[#132c52]"
                                  >
                                    Accept Update
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() => onDeclineProposal(q.id)}
                                    className="rounded border border-slate-300 bg-white px-2.5 py-1 font-medium text-slate-700"
                                  >
                                    Decline
                                  </button>
                                </div>
                              </div>
                            )}

                          {entry.resolutionStatus === "declined" && (
                            <p className="text-[11px] text-slate-500">
                              Proposed update declined; requirement remains
                              unresolved.
                            </p>
                          )}
                        </div>
                      </li>
                    );
                  })}
                </ul>
              </div>
            );
          })}
        </div>
      )}
    </section>
  );
}
