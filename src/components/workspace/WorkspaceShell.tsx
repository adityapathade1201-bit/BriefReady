"use client";

import { useState } from "react";
import { FileText, Info, RefreshCw, ShieldAlert } from "lucide-react";
import { BriefPreviewPanel } from "@/components/brief/BriefPreviewPanel";
import { ClarificationQuestionsPanel } from "@/components/brief/ClarificationQuestionsPanel";
import { ConflictInspector } from "@/components/requirements/ConflictInspector";
import { RequirementReviewList } from "@/components/requirements/RequirementReviewList";
import { SourceEvidenceInspector } from "@/components/requirements/SourceEvidenceInspector";
import { ReadinessSummaryBar } from "@/components/workspace/ReadinessSummaryBar";
import { RequestInputPanel } from "@/components/workspace/RequestInputPanel";
import type { ExtractedRequirement } from "@/types/brief";
import type {
  VerifiedAnalyzeResponse,
  VerifiedAnalyzeSuccessResponse,
} from "@/types/verification";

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
  const [result, setResult] =
    useState<VerifiedAnalyzeSuccessResponse | null>(null);
  const [selectedRequirement, setSelectedRequirement] =
    useState<ExtractedRequirement | null>(null);
  const [wasModifiedSinceAnalysis, setWasModifiedSinceAnalysis] =
    useState(false);

  function handleChangeText(nextValue: string) {
    setRequestText(nextValue);
    setErrorState(null);

    if (result && nextValue !== result.originalRequest.rawText) {
      // Prevent stale results from appearing as if they belong to edited input
      setResult(null);
      setSelectedRequirement(null);
      setWasModifiedSinceAnalysis(true);
    } else if (nextValue.trim().length === 0) {
      setWasModifiedSinceAnalysis(false);
    }
  }

  function handleClearAll() {
    setRequestText("");
    setErrorState(null);
    setResult(null);
    setSelectedRequirement(null);
    setWasModifiedSinceAnalysis(false);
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
        headers: {
          "Content-Type": "application/json",
        },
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

      setResult(payload);
      setWasModifiedSinceAnalysis(false);

      const firstSelectable =
        payload.classifications.confirmed[0] ??
        payload.classifications.unclear[0] ??
        payload.classifications.exclusions[0] ??
        payload.classifications.missing[0] ??
        null;
      setSelectedRequirement(firstSelectable);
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

  const totalRequirements = result
    ? result.classifications.confirmed.length +
      result.classifications.unclear.length +
      result.classifications.missing.length +
      result.classifications.exclusions.length
    : 0;

  return (
    <div className="mx-auto w-full max-w-7xl px-4 py-6 sm:px-6 lg:py-8">
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12 lg:items-start">
        {/* Left Column: Request Input + Interactive Source Evidence Inspector */}
        <div className="space-y-6 lg:col-span-5">
          <RequestInputPanel
            requestText={requestText}
            maxInputCharacters={maxInputCharacters}
            isAnalyzing={isAnalyzing}
            hasResult={result !== null}
            errorState={errorState}
            onChangeText={handleChangeText}
            onAnalyze={() => void runAnalysis()}
            onClearAll={handleClearAll}
          />

          {result && (
            <SourceEvidenceInspector
              originalRequest={result.originalRequest}
              selectedRequirement={selectedRequirement}
            />
          )}
        </div>

        {/* Right Column: Readiness, Conflicts, Requirement Review, Brief Preview & Questions */}
        <div className="space-y-6 lg:col-span-7">
          {!result ? (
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
                    Paste a client project request on the left (or load the
                    fictional example) and click{" "}
                    <span className="font-semibold text-[#0b192c]">
                      Analyze &amp; Verify Request
                    </span>{" "}
                    to inspect Confirmed, Unclear, and Missing requirements.
                  </p>
                </>
              )}
            </section>
          ) : (
            <div className="space-y-6" aria-live="polite">
              {result.verificationStatus === "VerificationIncomplete" && (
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

              <ReadinessSummaryBar
                readiness={result.readiness}
                verificationStatus={result.verificationStatus}
                model={result.metadata.model}
                totalDurationMs={result.metadata.totalDurationMs}
              />

              <ConflictInspector
                conflicts={result.conflicts}
                questions={result.brief.clarificationQuestions}
              />

              {totalRequirements === 0 &&
              result.verificationStatus === "Verified" ? (
                <div
                  role="status"
                  className="rounded-xl border border-slate-200 bg-white p-6 text-center shadow-xs"
                >
                  <h2 className="text-base font-semibold text-[#0b192c]">
                    No Meaningful Project Requirements Found
                  </h2>
                  <p className="mt-1.5 text-sm text-slate-600">
                    The submitted text did not contain verifiable project
                    deliverables or requirements. Add concrete scope details and
                    analyze again.
                  </p>
                </div>
              ) : (
                <>
                  <RequirementReviewList
                    confirmed={result.classifications.confirmed}
                    unclear={result.classifications.unclear}
                    missing={result.classifications.missing}
                    exclusions={result.classifications.exclusions}
                    selectedRequirementId={selectedRequirement?.id ?? null}
                    onSelectRequirement={(req) => setSelectedRequirement(req)}
                  />

                  <BriefPreviewPanel brief={result.brief} />

                  <ClarificationQuestionsPanel
                    questions={result.brief.clarificationQuestions}
                  />
                </>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
