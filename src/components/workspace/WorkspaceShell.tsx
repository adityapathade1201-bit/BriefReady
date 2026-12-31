"use client";

import { useState } from "react";
import { FileText, Info, RefreshCw, ShieldAlert } from "lucide-react";
import { BriefPreviewPanel } from "@/components/brief/BriefPreviewPanel";
import { ClarificationQuestionsPanel } from "@/components/brief/ClarificationQuestionsPanel";
import { PrintableBriefModal } from "@/components/brief/PrintableBriefModal";
import { ConflictInspector } from "@/components/requirements/ConflictInspector";
import { RequirementReviewList } from "@/components/requirements/RequirementReviewList";
import { SourceEvidenceInspector } from "@/components/requirements/SourceEvidenceInspector";
import { BriefComparisonView } from "@/components/workspace/BriefComparisonView";
import { ExplainableReadinessDashboard } from "@/components/workspace/ExplainableReadinessDashboard";
import { RequestInputPanel } from "@/components/workspace/RequestInputPanel";
import { VersionHistoryPanel } from "@/components/workspace/VersionHistoryPanel";
import {
  acceptClarificationInState,
  addManualRequirementInState,
  declineClarificationInState,
  editRequirementInState,
  initWorkingBriefState,
  removeManualRequirementInState,
  resetWorkingBriefInState,
  restoreRequirementInState,
  restoreVersionInState,
  saveExplicitRevisionInState,
  toggleDeliverableCompletionInState,
  updateBriefOverviewInState,
  type WorkingBriefState,
} from "@/lib/brief/editor-state";
import type { DemoScenario } from "@/lib/demo/scenarios";
import type { ExtractedRequirement } from "@/types/brief";
import type { ClarificationVerifyResponse } from "@/types/clarification";
import type { VerifiedAnalyzeResponse } from "@/types/verification";

interface WorkspaceShellProps {
  maxInputCharacters: number;
}

export function WorkspaceShell({ maxInputCharacters }: WorkspaceShellProps) {
  const [requestText, setRequestText] = useState("");
  const [isAnalyzing, setIsAnalyzing] = useState(false);
  const [errorState, setErrorState] = useState<{
    message: string;
    retryable: boolean;
  } | null>(null);
  const [workingState, setWorkingState] = useState<WorkingBriefState | null>(
    null
  );
  const [selectedRequirementId, setSelectedRequirementId] = useState<
    string | null
  >(null);
  const [wasModifiedSinceAnalysis, setWasModifiedSinceAnalysis] =
    useState(false);
  const [showPrintModal, setShowPrintModal] = useState(false);

  function handleChangeText(nextValue: string) {
    setRequestText(nextValue);
    setErrorState(null);

    if (workingState && nextValue !== workingState.originalRequest.rawText) {
      setWorkingState(null);
      setSelectedRequirementId(null);
      setWasModifiedSinceAnalysis(true);
    } else if (nextValue.trim().length === 0) {
      setWasModifiedSinceAnalysis(false);
    }
  }

  function handleClearAll() {
    setRequestText("");
    setErrorState(null);
    setWorkingState(null);
    setSelectedRequirementId(null);
    setWasModifiedSinceAnalysis(false);
    setShowPrintModal(false);
  }

  function handleLoadOfflineDemo(scenario: DemoScenario) {
    setRequestText(scenario.rawText);
    setErrorState(null);
    setWasModifiedSinceAnalysis(false);
    const nextState = initWorkingBriefState(scenario.offlineSnapshot);
    setWorkingState(nextState);
    const firstSelectable =
      nextState.workingBrief.requirements[0] ??
      nextState.workingBrief.exclusions[0] ??
      null;
    setSelectedRequirementId(firstSelectable?.id ?? null);
  }

  async function runAnalysis() {
    if (isAnalyzing) {
      return;
    }

    if (requestText.trim().length === 0) {
      setErrorState({
        message: "Please enter a client project request before analyzing.",
        retryable: false,
      });
      return;
    }

    if (requestText.length > maxInputCharacters) {
      setErrorState({
        message: `Project request exceeds the ${maxInputCharacters.toLocaleString()} character limit.`,
        retryable: false,
      });
      return;
    }

    setIsAnalyzing(true);
    setErrorState(null);

    try {
      const response = await fetch("/api/analyze", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ requestText }),
      });

      const payload = (await response.json()) as VerifiedAnalyzeResponse;
      if (!response.ok || !payload.ok) {
        const message =
          !payload.ok && payload.error?.message
            ? payload.error.message
            : "Failed to analyze and verify the project request.";
        const retryable = !payload.ok ? payload.error?.retryable ?? true : true;
        setErrorState({ message, retryable });
        return;
      }

      const nextState = initWorkingBriefState(payload);
      setWorkingState(nextState);
      setWasModifiedSinceAnalysis(false);

      const firstSelectable =
        nextState.workingBrief.requirements[0] ??
        nextState.workingBrief.exclusions[0] ??
        null;
      setSelectedRequirementId(firstSelectable?.id ?? null);
    } catch {
      setErrorState({
        message:
          "Network error while contacting the analysis service. Your input has been preserved.",
        retryable: true,
      });
    } finally {
      setIsAnalyzing(false);
    }
  }

  function handleChangeClarificationAnswer(
    questionId: string,
    answerText: string
  ) {
    setWorkingState((prev) => {
      if (!prev) return prev;
      const existing = prev.clarificationAnswers[questionId];
      if (!existing) return prev;
      return {
        ...prev,
        clarificationAnswers: {
          ...prev.clarificationAnswers,
          [questionId]: {
            ...existing,
            answerText,
            error: null,
          },
        },
      };
    });
  }

  async function handleVerifyClarification(questionId: string) {
    if (!workingState) return;
    const entry = workingState.clarificationAnswers[questionId];
    const question = workingState.workingBrief.clarificationQuestions.find(
      (q) => q.id === questionId
    );
    if (!entry || !question || entry.isVerifying) return;

    const targetReq = workingState.workingBrief.requirements.find(
      (r) => r.id === entry.requirementId
    );

    const existingConfirmedContext = workingState.workingBrief.requirements
      .filter((r) => r.status === "Confirmed")
      .map((r) => ({
        id: r.id,
        title: r.title,
        category: r.category,
        description: r.description,
      }));

    setWorkingState((prev) => {
      if (!prev) return prev;
      const cur = prev.clarificationAnswers[questionId];
      if (!cur) return prev;
      return {
        ...prev,
        clarificationAnswers: {
          ...prev.clarificationAnswers,
          [questionId]: { ...cur, isVerifying: true, error: null },
        },
      };
    });

    try {
      const res = await fetch("/api/clarify", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          questionId,
          requirementId: entry.requirementId,
          questionText: question.question,
          unresolvedTitle: targetReq?.title ?? question.question,
          unresolvedCategory: targetReq?.category ?? "Other",
          answerText: entry.answerText,
          originalRequestText: workingState.originalRequest.rawText,
          existingConfirmedContext,
        }),
      });

      const payload = (await res.json()) as ClarificationVerifyResponse;
      if (!res.ok || !payload.ok) {
        const msg =
          !payload.ok && payload.error?.message
            ? payload.error.message
            : "Failed to verify client clarification answer.";
        setWorkingState((prev) => {
          if (!prev) return prev;
          const cur = prev.clarificationAnswers[questionId];
          if (!cur) return prev;
          return {
            ...prev,
            clarificationAnswers: {
              ...prev.clarificationAnswers,
              [questionId]: { ...cur, isVerifying: false, error: msg },
            },
          };
        });
        return;
      }

      setWorkingState((prev) => {
        if (!prev) return prev;
        const cur = prev.clarificationAnswers[questionId];
        if (!cur) return prev;
        return {
          ...prev,
          clarificationAnswers: {
            ...prev.clarificationAnswers,
            [questionId]: {
              ...cur,
              isVerifying: false,
              error: null,
              verification: payload,
              resolutionStatus: "proposed",
            },
          },
        };
      });
    } catch {
      setWorkingState((prev) => {
        if (!prev) return prev;
        const cur = prev.clarificationAnswers[questionId];
        if (!cur) return prev;
        return {
          ...prev,
          clarificationAnswers: {
            ...prev.clarificationAnswers,
            [questionId]: {
              ...cur,
              isVerifying: false,
              error:
                "Network error while verifying clarification. Your answer was preserved.",
            },
          },
        };
      });
    }
  }

  const selectedRequirement: ExtractedRequirement | null = workingState
    ? [
        ...workingState.workingBrief.requirements,
        ...workingState.workingBrief.exclusions,
      ].find((r) => r.id === selectedRequirementId) ?? null
    : null;

  const originalRequirementIds = new Set(
    workingState
      ? [
          ...workingState.originalAnalysis.brief.requirements.map((r) => r.id),
          ...workingState.originalAnalysis.brief.exclusions.map((e) => e.id),
        ]
      : []
  );

  const totalRequirements = workingState
    ? workingState.workingBrief.requirements.length +
      workingState.workingBrief.exclusions.length
    : 0;

  const isOfflineDemo =
    workingState?.originalAnalysis.metadata.provider === "offline-demo";

  return (
    <>
      <div
        className={`mx-auto w-full max-w-7xl px-4 py-6 sm:px-6 lg:py-8 ${
          showPrintModal ? "no-print" : ""
        }`}
      >
        <div className="mb-5 flex flex-wrap items-center justify-between gap-2 rounded-lg border border-slate-200 bg-white px-4 py-2.5 text-xs text-slate-600 shadow-xs">
          <span className="flex items-center gap-2">
            <Info className="h-4 w-4 text-teal-700" aria-hidden="true" />
            <span>
              <strong>Session-only workspace:</strong> client requests and
              working edits stay in memory for this session and are not saved to
              browser storage or a database.
            </span>
          </span>
        </div>

        <div className="grid grid-cols-1 gap-6 lg:grid-cols-12 lg:items-start">
          <div className="space-y-6 lg:col-span-5">
            <RequestInputPanel
              requestText={requestText}
              maxInputCharacters={maxInputCharacters}
              isAnalyzing={isAnalyzing}
              hasResult={workingState !== null}
              errorState={errorState}
              onChangeText={handleChangeText}
              onAnalyze={() => void runAnalysis()}
              onClearAll={handleClearAll}
              onLoadOfflineDemo={handleLoadOfflineDemo}
            />

            {workingState && (
              <SourceEvidenceInspector
                originalRequest={workingState.originalRequest}
                clarificationSources={
                  workingState.workingBrief.clarificationSources
                }
                selectedRequirement={selectedRequirement}
              />
            )}
          </div>

          <div className="space-y-6 lg:col-span-7">
            {!workingState ? (
              <section
                role="status"
                aria-live="polite"
                className="flex min-h-[340px] flex-col items-center justify-center rounded-xl border border-dashed border-slate-300 bg-white px-6 py-14 text-center shadow-xs"
              >
                <div className="mb-4 flex h-12 w-12 items-center justify-center rounded-full bg-[#0b192c]/5 text-[#0b192c]">
                  <FileText className="h-6 w-6" aria-hidden="true" />
                </div>

                {isAnalyzing ? (
                  <>
                    <h2 className="text-base font-semibold text-[#0b192c]">
                      Extracting &amp; Verifying Requirements...
                    </h2>
                    <p className="mt-2 max-w-md text-sm text-slate-600">
                      Running structured extraction, verbatim offset checks, and
                      semantic verification against your client request.
                    </p>
                  </>
                ) : wasModifiedSinceAnalysis ? (
                  <>
                    <div className="mb-2 inline-flex items-center gap-1.5 rounded-full border border-teal-200 bg-teal-50 px-3 py-1 text-xs font-medium text-teal-900">
                      <Info className="h-3.5 w-3.5" aria-hidden="true" />
                      Request modified
                    </div>
                    <h2 className="text-base font-semibold text-[#0b192c]">
                      Previous Results Cleared for Accuracy
                    </h2>
                    <p className="mt-2 max-w-md text-sm text-slate-600">
                      Your request text changed after the last analysis. Click{" "}
                      <span className="font-semibold text-[#0b192c]">
                        Analyze &amp; Verify Request
                      </span>{" "}
                      to generate updated results for the edited text.
                    </p>
                  </>
                ) : (
                  <>
                    <h2 className="text-base font-semibold text-[#0b192c]">
                      No Verified Brief Yet
                    </h2>
                    <p className="mt-2 max-w-md text-sm leading-relaxed text-slate-600">
                      Paste a client project request on the left (or select a
                      demo scenario) and click{" "}
                      <span className="font-semibold text-[#0b192c]">
                        Analyze &amp; Verify Request
                      </span>{" "}
                      to inspect, edit, clarify, and export your project brief.
                    </p>
                  </>
                )}
              </section>
            ) : (
              <div className="space-y-6" aria-live="polite">
                {isOfflineDemo && (
                  <div
                    role="status"
                    className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-amber-300 bg-amber-50 px-4 py-3 text-xs text-amber-950"
                  >
                    <span>
                      <strong>
                        Precomputed Demo Snapshot (Offline — Not Live Gemini
                        Output):
                      </strong>{" "}
                      Click <strong>Analyze &amp; Verify Request</strong> to run
                      live AI extraction and verification.
                    </span>
                  </div>
                )}

                {workingState.originalAnalysis.verificationStatus ===
                  "VerificationIncomplete" && (
                  <div
                    role="alert"
                    className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-amber-300 bg-amber-50 p-4 text-sm text-amber-950"
                  >
                    <div className="flex items-start gap-2.5">
                      <ShieldAlert
                        className="mt-0.5 h-5 w-5 shrink-0 text-amber-700"
                        aria-hidden="true"
                      />
                      <div>
                        <p className="font-semibold">
                          Semantic Verification Incomplete
                        </p>
                        <p className="text-xs text-amber-900">
                          Preliminary extraction succeeded, but semantic
                          verification could not finish. No requirements were
                          promoted to Confirmed.
                        </p>
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() => void runAnalysis()}
                      disabled={isAnalyzing}
                      className="inline-flex items-center gap-1.5 rounded-md border border-amber-400 bg-white px-3 py-1.5 text-xs font-semibold text-amber-900 hover:bg-amber-100"
                    >
                      <RefreshCw className="h-3.5 w-3.5" aria-hidden="true" />
                      Retry Verification
                    </button>
                  </div>
                )}

                <ExplainableReadinessDashboard
                  assessment={workingState.explainableReadiness}
                  model={workingState.originalAnalysis.metadata.model}
                  totalDurationMs={
                    workingState.originalAnalysis.metadata.totalDurationMs
                  }
                />

                <ConflictInspector
                  conflicts={workingState.conflicts}
                  questions={workingState.workingBrief.clarificationQuestions}
                />

                {totalRequirements === 0 &&
                workingState.originalAnalysis.verificationStatus ===
                  "Verified" ? (
                  <div
                    role="status"
                    className="rounded-xl border border-slate-200 bg-white p-6 text-center shadow-xs"
                  >
                    <h2 className="text-base font-semibold text-[#0b192c]">
                      No Meaningful Project Requirements Found
                    </h2>
                    <p className="mt-1.5 text-sm text-slate-600">
                      The submitted text did not contain verifiable project
                      deliverables or requirements. Add concrete scope details
                      and analyze again.
                    </p>
                  </div>
                ) : (
                  <>
                    <RequirementReviewList
                      requirements={workingState.workingBrief.requirements}
                      exclusions={workingState.workingBrief.exclusions}
                      originalRequirementIds={originalRequirementIds}
                      selectedRequirementId={selectedRequirementId}
                      onSelectRequirement={(req) =>
                        setSelectedRequirementId(req.id)
                      }
                      onEditRequirement={(reqId, updates) =>
                        setWorkingState((prev) =>
                          prev
                            ? editRequirementInState(prev, reqId, updates)
                            : prev
                        )
                      }
                      onRestoreRequirement={(reqId) =>
                        setWorkingState((prev) =>
                          prev ? restoreRequirementInState(prev, reqId) : prev
                        )
                      }
                      onAddManualRequirement={(input) =>
                        setWorkingState((prev) =>
                          prev ? addManualRequirementInState(prev, input) : prev
                        )
                      }
                      onRemoveManualRequirement={(reqId) =>
                        setWorkingState((prev) =>
                          prev
                            ? removeManualRequirementInState(prev, reqId)
                            : prev
                        )
                      }
                    />

                    <BriefComparisonView state={workingState} />

                    <BriefPreviewPanel
                      state={workingState}
                      onUpdateOverview={(updates) =>
                        setWorkingState((prev) =>
                          prev
                            ? updateBriefOverviewInState(prev, updates)
                            : prev
                        )
                      }
                      onToggleDeliverable={(deliverableId) =>
                        setWorkingState((prev) =>
                          prev
                            ? toggleDeliverableCompletionInState(
                                prev,
                                deliverableId
                              )
                            : prev
                        )
                      }
                      onResetToOriginal={() =>
                        setWorkingState((prev) =>
                          prev ? resetWorkingBriefInState(prev) : prev
                        )
                      }
                      onOpenPrintPreview={() => setShowPrintModal(true)}
                    />

                    <ClarificationQuestionsPanel
                      state={workingState}
                      onChangeAnswer={handleChangeClarificationAnswer}
                      onVerifyAnswer={(qId) =>
                        void handleVerifyClarification(qId)
                      }
                      onAcceptProposal={(qId) =>
                        setWorkingState((prev) =>
                          prev ? acceptClarificationInState(prev, qId) : prev
                        )
                      }
                      onDeclineProposal={(qId) =>
                        setWorkingState((prev) =>
                          prev ? declineClarificationInState(prev, qId) : prev
                        )
                      }
                    />

                    <VersionHistoryPanel
                      versions={workingState.versions}
                      onSaveRevision={() =>
                        setWorkingState((prev) =>
                          prev ? saveExplicitRevisionInState(prev) : prev
                        )
                      }
                      onRestoreVersion={(versionNumber) =>
                        setWorkingState((prev) =>
                          prev
                            ? restoreVersionInState(prev, versionNumber)
                            : prev
                        )
                      }
                    />
                  </>
                )}
              </div>
            )}
          </div>
        </div>
      </div>

      {showPrintModal && workingState && (
        <PrintableBriefModal
          state={workingState}
          onClose={() => setShowPrintModal(false)}
        />
      )}
    </>
  );
}
