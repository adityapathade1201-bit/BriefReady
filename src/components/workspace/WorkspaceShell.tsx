"use client";

import { useRef, useState } from "react";
import {
  AlertTriangle,
  FileText,
  History,
  Info,
  Loader2,
  Printer,
  RefreshCw,
  ShieldAlert,
  ShieldCheck,
} from "lucide-react";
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
import { DEMO_SCENARIOS, type DemoScenario } from "@/lib/demo/scenarios";
import type { ExtractedRequirement } from "@/types/brief";
import type { ClarificationVerifyResponse } from "@/types/clarification";
import type { VerifiedAnalyzeResponse } from "@/types/verification";

type WorkspaceTab =
  | "review"
  | "brief"
  | "readiness"
  | "compare"
  | "history";

interface WorkspaceShellProps {
  maxInputCharacters: number;
}

function getInitialScenarioFromUrl(): {
  scenario: DemoScenario | null;
  isDemoMode: boolean;
} {
  if (typeof window === "undefined") {
    return { scenario: null, isDemoMode: false };
  }
  const params = new URLSearchParams(window.location.search);
  const scenarioId = params.get("scenario");
  const mode = params.get("mode");
  if (!scenarioId) {
    return { scenario: null, isDemoMode: false };
  }
  const matched = DEMO_SCENARIOS.find((s) => s.id === scenarioId) ?? null;
  return { scenario: matched, isDemoMode: mode === "demo" };
}

export function WorkspaceShell({ maxInputCharacters }: WorkspaceShellProps) {
  const [requestText, setRequestText] = useState(
    () => getInitialScenarioFromUrl().scenario?.rawText ?? ""
  );
  const [isAnalyzing, setIsAnalyzing] = useState(false);
  const [errorState, setErrorState] = useState<{
    message: string;
    retryable: boolean;
  } | null>(null);
  const [workingState, setWorkingState] = useState<WorkingBriefState | null>(
    () => {
      const { scenario, isDemoMode } = getInitialScenarioFromUrl();
      if (scenario && isDemoMode) {
        return initWorkingBriefState(scenario.offlineSnapshot);
      }
      return null;
    }
  );
  const [selectedRequirementId, setSelectedRequirementId] = useState<
    string | null
  >(() => {
    const { scenario, isDemoMode } = getInitialScenarioFromUrl();
    if (scenario && isDemoMode) {
      const first =
        scenario.offlineSnapshot.brief.requirements[0] ??
        scenario.offlineSnapshot.brief.exclusions[0] ??
        null;
      return first?.id ?? null;
    }
    return null;
  });
  const [wasModifiedSinceAnalysis, setWasModifiedSinceAnalysis] =
    useState(false);
  const [activeTab, setActiveTab] = useState<WorkspaceTab>("review");
  const [showInputEditor, setShowInputEditor] = useState(false);
  const [showPrintModal, setShowPrintModal] = useState(false);
  const analysisTokenRef = useRef(0);
  const clarifyTokenRef = useRef<Record<string, number>>({});

  function handleChangeText(nextValue: string) {
    analysisTokenRef.current += 1;
    setRequestText(nextValue);
    setErrorState(null);

    if (workingState && nextValue !== workingState.originalRequest.rawText) {
      setWorkingState(null);
      setSelectedRequirementId(null);
      setWasModifiedSinceAnalysis(true);
      setActiveTab("review");
    } else if (nextValue.trim().length === 0) {
      setWasModifiedSinceAnalysis(false);
    }
  }

  function handleClearAll() {
    analysisTokenRef.current += 1;
    clarifyTokenRef.current = {};
    setRequestText("");
    setErrorState(null);
    setWorkingState(null);
    setSelectedRequirementId(null);
    setWasModifiedSinceAnalysis(false);
    setShowPrintModal(false);
    setShowInputEditor(false);
    setActiveTab("review");
  }

  function handleLoadOfflineDemo(scenario: DemoScenario) {
    setRequestText(scenario.rawText);
    setErrorState(null);
    setWasModifiedSinceAnalysis(false);
    setShowInputEditor(false);
    const nextState = initWorkingBriefState(scenario.offlineSnapshot);
    setWorkingState(nextState);
    const firstSelectable =
      nextState.workingBrief.requirements[0] ??
      nextState.workingBrief.exclusions[0] ??
      null;
    setSelectedRequirementId(firstSelectable?.id ?? null);
    setActiveTab("review");
  }

  async function runAnalysis() {
    if (isAnalyzing) return;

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
    const currentToken = ++analysisTokenRef.current;

    try {
      const response = await fetch("/api/analyze", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ requestText }),
      });

      const payload = (await response.json()) as VerifiedAnalyzeResponse;
      if (currentToken !== analysisTokenRef.current) {
        return;
      }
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
      setShowInputEditor(false);
      setActiveTab("review");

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
          [questionId]: { ...existing, answerText, error: null },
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

    const currentAnalyzeToken = analysisTokenRef.current;
    const nextClarifyToken = (clarifyTokenRef.current[questionId] ?? 0) + 1;
    clarifyTokenRef.current[questionId] = nextClarifyToken;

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
      if (
        currentAnalyzeToken !== analysisTokenRef.current ||
        nextClarifyToken !== clarifyTokenRef.current[questionId]
      ) {
        return;
      }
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

  const tabs: ReadonlyArray<{ id: WorkspaceTab; label: string }> = [
    { id: "review", label: "Review & Evidence" },
    { id: "brief", label: "Editable Brief" },
    { id: "readiness", label: "Readiness Breakdown" },
    { id: "compare", label: "Before & After" },
    {
      id: "history",
      label: `Version History (${workingState?.versions.length ?? 0})`,
    },
  ];

  return (
    <>
      <div
        className={`mx-auto w-full max-w-[1440px] px-4 py-5 sm:px-6 ${
          showPrintModal ? "no-print" : ""
        }`}
      >
        {/* Empty / Pre-Analysis Workspace Experience */}
        {!workingState ? (
          <div className="space-y-6">
            <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-[#E2E6E0] bg-white px-4 py-2.5 text-xs text-slate-600">
              <span className="flex items-center gap-2">
                <Info
                  className="h-4 w-4 shrink-0 text-[#0D897B]"
                  aria-hidden="true"
                />
                <span>
                  <strong>Session-only workspace:</strong> avoid entering
                  secrets or sensitive personal data. Client requests are
                  processed by Google Gemini for live analysis, are not saved
                  to a database, and are lost when this session ends.
                </span>
              </span>
            </div>

            <div className="grid grid-cols-1 gap-6 lg:grid-cols-12 lg:items-start">
              <div className="lg:col-span-7">
                <RequestInputPanel
                  requestText={requestText}
                  maxInputCharacters={maxInputCharacters}
                  isAnalyzing={isAnalyzing}
                  hasResult={false}
                  errorState={errorState}
                  onChangeText={handleChangeText}
                  onAnalyze={() => void runAnalysis()}
                  onClearAll={handleClearAll}
                  onLoadOfflineDemo={handleLoadOfflineDemo}
                />
              </div>

              <div className="space-y-4 lg:col-span-5">
                <section
                  role="status"
                  aria-live="polite"
                  className="rounded-xl border border-[#E2E6E0] bg-white p-5"
                >
                  {isAnalyzing ? (
                    <div className="flex items-start gap-3">
                      <Loader2
                        className="mt-0.5 h-5 w-5 shrink-0 animate-spin text-[#0D897B]"
                        aria-hidden="true"
                      />
                      <div>
                        <h2 className="text-base font-semibold text-[#0B192C]">
                          Extracting &amp; Verifying Requirements...
                        </h2>
                        <p className="mt-1 text-sm text-slate-600">
                          Running structured extraction, verbatim character-offset
                          checks, and semantic verification against your client
                          request.
                        </p>
                      </div>
                    </div>
                  ) : wasModifiedSinceAnalysis ? (
                    <div>
                      <span className="inline-flex items-center gap-1 rounded-full border border-teal-200 bg-[#EEF8F6] px-2.5 py-0.5 text-xs font-medium text-[#0A6E62]">
                        Request modified
                      </span>
                      <h2 className="mt-2 text-base font-semibold text-[#0B192C]">
                        Previous Results Cleared for Accuracy
                      </h2>
                      <p className="mt-1 text-sm text-slate-600">
                        Your request text changed. Click{" "}
                        <strong>Analyze &amp; Verify Request</strong> to
                        generate updated results.
                      </p>
                    </div>
                  ) : (
                    <div>
                      <div className="flex items-center gap-2">
                        <FileText
                          className="h-5 w-5 text-[#0D897B]"
                          aria-hidden="true"
                        />
                        <h2 className="text-base font-semibold text-[#0B192C]">
                          No Verified Brief Yet
                        </h2>
                      </div>
                      <p className="mt-2 text-sm leading-relaxed text-slate-600">
                        After you run analysis, BriefReady opens the
                        three-column evidence workspace where you can:
                      </p>
                      <ul className="mt-3 space-y-1.5 text-xs text-slate-700">
                        <li>
                          &bull; Review <strong>Confirmed</strong>,{" "}
                          <strong>Unclear</strong>, and <strong>Missing</strong>{" "}
                          items
                        </li>
                        <li>
                          &bull; Highlight exact verbatim quotations in the
                          original request
                        </li>
                        <li>
                          &bull; Verify client clarification answers and export
                          Markdown, JSON, or PDF
                        </li>
                      </ul>
                    </div>
                  )}
                </section>
              </div>
            </div>
          </div>
        ) : (
          /* Active Verified Workspace */
          <div className="space-y-4">
            {/* Compact Workspace Overview & Action Bar */}
            <section
              aria-label="Project overview"
              className="rounded-xl border border-[#E2E6E0] bg-white px-4 py-3.5 shadow-2xs"
            >
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div className="min-w-0">
                  <div className="flex flex-wrap items-center gap-2 text-xs text-slate-500">
                    <span>Workspace</span>
                    <span>/</span>
                    <span className="font-medium text-[#0D897B]">
                      {workingState.originalAnalysis.verificationStatus ===
                      "Verified"
                        ? "Semantically Verified"
                        : "Verification Incomplete"}
                    </span>
                    <span>&bull;</span>
                    <span>{workingState.originalAnalysis.metadata.model}</span>
                  </div>
                  <h1 className="truncate text-lg font-bold text-[#0B192C]">
                    {workingState.workingBrief.title}
                  </h1>
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    onClick={() => setActiveTab("readiness")}
                    className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-[#F7F8F6] px-2.5 py-1.5 text-xs font-semibold text-[#0B192C] hover:bg-slate-100"
                  >
                    <ShieldCheck
                      className="h-3.5 w-3.5 text-[#0D897B]"
                      aria-hidden="true"
                    />
                    Readiness:{" "}
                    {workingState.explainableReadiness.readinessScore}%
                  </button>

                  <span className="rounded-md bg-emerald-50 px-2 py-1 text-xs font-semibold text-emerald-900 border border-emerald-200">
                    Confirmed: {workingState.explainableReadiness.confirmedCount}
                  </span>
                  <span className="rounded-md bg-amber-50 px-2 py-1 text-xs font-semibold text-amber-900 border border-amber-200">
                    Unclear: {workingState.explainableReadiness.unclearCount}
                  </span>
                  <span className="rounded-md bg-red-50 px-2 py-1 text-xs font-semibold text-red-900 border border-red-200">
                    Missing: {workingState.explainableReadiness.missingCount}
                  </span>

                  {workingState.conflicts.length > 0 && (
                    <span className="inline-flex items-center gap-1 rounded-md border border-amber-300 bg-amber-100 px-2 py-1 text-xs font-semibold text-amber-950">
                      <AlertTriangle className="h-3.5 w-3.5" aria-hidden="true" />
                      {workingState.conflicts.length} Conflict(s)
                    </span>
                  )}

                  <button
                    type="button"
                    onClick={() => setActiveTab("history")}
                    className="inline-flex items-center gap-1 rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs font-medium text-[#0B192C] hover:bg-slate-50"
                  >
                    <History className="h-3.5 w-3.5" aria-hidden="true" />
                    History
                  </button>

                  <button
                    type="button"
                    onClick={() => setShowPrintModal(true)}
                    className="inline-flex items-center gap-1 rounded-lg bg-[#0D897B] px-3 py-1.5 text-xs font-semibold text-white hover:bg-[#0A6E62]"
                  >
                    <Printer className="h-3.5 w-3.5" aria-hidden="true" />
                    Export / Print
                  </button>
                </div>
              </div>

              {/* Workspace Navigation Tabs */}
              <div
                role="tablist"
                aria-label="Workspace views"
                className="mt-3 flex flex-wrap gap-1.5 border-t border-slate-100 pt-3"
              >
                {tabs.map((tab) => {
                  const isActive = activeTab === tab.id;
                  return (
                    <button
                      key={tab.id}
                      role="tab"
                      type="button"
                      aria-selected={isActive}
                      onClick={() => setActiveTab(tab.id)}
                      className={`rounded-lg px-3 py-1.5 text-xs font-semibold transition-colors ${
                        isActive
                          ? "bg-[#0B192C] text-white"
                          : "bg-slate-100 text-slate-700 hover:bg-slate-200"
                      }`}
                    >
                      {tab.label}
                    </button>
                  );
                })}
              </div>
            </section>

            {/* Offline Demo or VerificationIncomplete Banners */}
            {isOfflineDemo && (
              <div
                role="status"
                className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-amber-300 bg-amber-50 px-4 py-2.5 text-xs text-amber-950"
              >
                <span>
                  <strong>
                    Precomputed Demo Snapshot (Offline — Not Live Gemini
                    Output):
                  </strong>{" "}
                  Click <strong>New / Edit Request</strong> to run live AI
                  extraction and verification.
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

            {/* Tab Views */}
            {activeTab === "review" && (
              <>
                <nav
                  aria-label="Mobile section quick navigation"
                  className="flex gap-2 overflow-x-auto lg:hidden"
                >
                  <a
                    href="#ws-sources"
                    className="rounded-md border border-slate-300 bg-white px-3 py-1.5 text-xs font-semibold text-[#0B192C]"
                  >
                    Sources
                  </a>
                  <a
                    href="#ws-requirements"
                    className="rounded-md border border-slate-300 bg-white px-3 py-1.5 text-xs font-semibold text-[#0B192C]"
                  >
                    Requirements
                  </a>
                  <a
                    href="#ws-clarifications"
                    className="rounded-md border border-slate-300 bg-white px-3 py-1.5 text-xs font-semibold text-[#0B192C]"
                  >
                    Clarifications
                  </a>
                </nav>

                <div className="grid grid-cols-1 gap-5 lg:grid-cols-12 lg:items-start">
                  {/* Left Column (25% -> 3/12): Client Request & Sources */}
                  <div id="ws-sources" className="space-y-4 lg:col-span-3">
                  <div className="flex items-center justify-between rounded-lg border border-[#E2E6E0] bg-white px-3.5 py-2.5 text-xs">
                    <span className="font-semibold text-[#0B192C]">
                      Client Request &amp; Sources
                    </span>
                    <button
                      type="button"
                      onClick={() => setShowInputEditor((p) => !p)}
                      className="font-semibold text-[#0D897B] hover:underline"
                    >
                      {showInputEditor ? "Hide Editor" : "New / Edit Request"}
                    </button>
                  </div>

                  {showInputEditor && (
                    <RequestInputPanel
                      requestText={requestText}
                      maxInputCharacters={maxInputCharacters}
                      isAnalyzing={isAnalyzing}
                      hasResult={true}
                      errorState={errorState}
                      onChangeText={handleChangeText}
                      onAnalyze={() => void runAnalysis()}
                      onClearAll={handleClearAll}
                      onLoadOfflineDemo={handleLoadOfflineDemo}
                    />
                  )}

                  <SourceEvidenceInspector
                    originalRequest={workingState.originalRequest}
                    clarificationSources={
                      workingState.workingBrief.clarificationSources
                    }
                    selectedRequirement={selectedRequirement}
                  />
                </div>

                {/* Center Column (42% -> 5/12): Requirement Review */}
                <div id="ws-requirements" className="space-y-4 lg:col-span-5">
                  {totalRequirements === 0 &&
                  workingState.originalAnalysis.verificationStatus ===
                    "Verified" ? (
                    <div
                      role="status"
                      className="rounded-xl border border-[#E2E6E0] bg-white p-6 text-center"
                    >
                      <h2 className="text-base font-semibold text-[#0B192C]">
                        No Meaningful Project Requirements Found
                      </h2>
                      <p className="mt-1.5 text-sm text-slate-600">
                        The submitted text did not contain verifiable project
                        deliverables or requirements.
                      </p>
                    </div>
                  ) : (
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
                  )}
                </div>

                {/* Right Column (33% -> 4/12): Conflicts & Clarification */}
                <div id="ws-clarifications" className="space-y-4 lg:col-span-4">
                  <ConflictInspector
                    conflicts={workingState.conflicts}
                    questions={workingState.workingBrief.clarificationQuestions}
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
                </div>
              </div>
              </>
            )}

            {activeTab === "brief" && (
              <BriefPreviewPanel
                state={workingState}
                onUpdateOverview={(updates) =>
                  setWorkingState((prev) =>
                    prev ? updateBriefOverviewInState(prev, updates) : prev
                  )
                }
                onToggleDeliverable={(deliverableId) =>
                  setWorkingState((prev) =>
                    prev
                      ? toggleDeliverableCompletionInState(prev, deliverableId)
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
            )}

            {activeTab === "readiness" && (
              <ExplainableReadinessDashboard
                assessment={workingState.explainableReadiness}
                model={workingState.originalAnalysis.metadata.model}
                totalDurationMs={
                  workingState.originalAnalysis.metadata.totalDurationMs
                }
              />
            )}

            {activeTab === "compare" && (
              <BriefComparisonView state={workingState} />
            )}

            {activeTab === "history" && (
              <VersionHistoryPanel
                versions={workingState.versions}
                onSaveRevision={() =>
                  setWorkingState((prev) =>
                    prev ? saveExplicitRevisionInState(prev) : prev
                  )
                }
                onRestoreVersion={(versionNumber) =>
                  setWorkingState((prev) =>
                    prev ? restoreVersionInState(prev, versionNumber) : prev
                  )
                }
              />
            )}
          </div>
        )}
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
