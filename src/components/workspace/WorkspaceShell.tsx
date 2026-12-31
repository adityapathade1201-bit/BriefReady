"use client";

import { useState } from "react";
import {
  AlertCircle,
  AlertTriangle,
  Ban,
  CheckCircle2,
  CheckSquare,
  FileText,
  HelpCircle,
  Info,
  Loader2,
  RefreshCw,
  ShieldAlert,
  ShieldCheck,
  Sparkles,
} from "lucide-react";
import { StatusBadge } from "@/components/ui/StatusBadge";
import type { ExtractedRequirement } from "@/types/brief";
import type {
  VerifiedAnalyzeResponse,
  VerifiedAnalyzeSuccessResponse,
} from "@/types/verification";

interface WorkspaceShellProps {
  maxInputCharacters: number;
}

function RequirementList({
  title,
  items,
  emptyText,
}: {
  title: string;
  items: readonly ExtractedRequirement[];
  emptyText: string;
}) {
  return (
    <div>
      <h3 className="text-xs font-semibold uppercase tracking-wide text-slate-500">
        {title} ({items.length})
      </h3>
      {items.length === 0 ? (
        <p className="mt-1.5 text-xs text-slate-500">{emptyText}</p>
      ) : (
        <div className="mt-2 space-y-2.5">
          {items.map((req) => (
            <article
              key={req.id}
              className="rounded-lg border border-slate-200 bg-slate-50/60 p-3.5"
            >
              <div className="flex flex-wrap items-start justify-between gap-2">
                <h4 className="text-sm font-semibold text-[#0b192c]">
                  {req.title}
                </h4>
                <div className="flex flex-wrap items-center gap-1.5">
                  <span className="rounded-full border border-slate-300 bg-white px-2 py-0.5 text-xs font-medium text-slate-700">
                    {req.category}
                  </span>
                  <StatusBadge status={req.status} />
                </div>
              </div>
              <p className="mt-1.5 text-sm text-slate-700">{req.description}</p>
              {req.evidence.length > 0 && (
                <ul className="mt-2 space-y-1">
                  {req.evidence.map((ev, idx) => (
                    <li
                      key={`${req.id}-ev-${idx}`}
                      className="rounded border border-slate-200 bg-white px-2.5 py-1.5 text-xs text-slate-700"
                    >
                      &ldquo;{ev.quotation}&rdquo;{" "}
                      <span className="font-mono text-slate-500">
                        [{ev.startOffset}..{ev.endOffset}]
                      </span>
                    </li>
                  ))}
                </ul>
              )}
            </article>
          ))}
        </div>
      )}
    </div>
  );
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

  const characterCount = requestText.length;
  const isEmpty = requestText.trim().length === 0;
  const isOverLimit = characterCount > maxInputCharacters;
  const canSubmit = !isAnalyzing && !isEmpty && !isOverLimit;

  async function runAnalysis() {
    if (isAnalyzing) {
      return;
    }

    if (isEmpty) {
      setErrorState({
        message: "Please enter a client project request before analyzing.",
        retryable: false,
      });
      return;
    }

    if (isOverLimit) {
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

  return (
    <div className="mx-auto w-full max-w-6xl px-4 py-8 sm:px-6">
      <div className="mb-6 flex flex-col gap-3 rounded-xl border border-teal-200 bg-teal-50/80 p-4 text-teal-950 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex items-start gap-3">
          <Info
            className="mt-0.5 h-5 w-5 shrink-0 text-teal-700"
            aria-hidden="true"
          />
          <div>
            <p className="text-sm font-semibold">
              Phase 2 — Evidence Verification &amp; Requirement Intelligence
            </p>
            <p className="text-sm text-teal-900">
              Requirements are extracted, checked for verbatim source offsets,
              and semantically verified before any item can be marked Confirmed.
            </p>
          </div>
        </div>
        <span className="inline-flex w-fit shrink-0 items-center gap-1.5 rounded-full border border-teal-300 bg-white px-3 py-1 text-xs font-medium text-teal-800">
          <ShieldCheck className="h-3.5 w-3.5" aria-hidden="true" />
          Evidence Gate Active
        </span>
      </div>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        <section
          aria-labelledby="client-request-heading"
          className="flex flex-col rounded-xl border border-slate-200 bg-white p-5 shadow-xs lg:col-span-5"
        >
          <div className="mb-4 flex items-center justify-between gap-2">
            <h1
              id="client-request-heading"
              className="text-base font-semibold text-[#0b192c]"
            >
              Client Project Request
            </h1>
            <span className="text-xs font-medium text-slate-500">
              Source: Immutable
            </span>
          </div>

          <label
            htmlFor="client-request-input"
            className="mb-2 text-sm text-slate-700"
          >
            Paste the client&apos;s raw email, message, or discovery notes below.
          </label>

          <textarea
            id="client-request-input"
            name="clientRequest"
            rows={12}
            value={requestText}
            onChange={(event) => setRequestText(event.target.value)}
            disabled={isAnalyzing}
            placeholder="Paste client project request here (for example: scope notes, timeline expectations, budget hints, or explicit exclusions)..."
            aria-describedby="request-char-count request-phase-note"
            className="w-full flex-1 resize-y rounded-lg border border-slate-300 bg-slate-50/50 p-3.5 text-sm text-[#0b192c] placeholder:text-slate-400 focus:border-teal-600 focus:bg-white disabled:cursor-not-allowed disabled:opacity-70"
          />

          <div className="mt-3 flex flex-wrap items-center justify-between gap-2 text-xs">
            <span
              id="request-char-count"
              className={
                isOverLimit
                  ? "font-semibold text-red-700"
                  : "text-slate-600"
              }
            >
              {characterCount.toLocaleString()} /{" "}
              {maxInputCharacters.toLocaleString()} characters
            </span>
            <span id="request-phase-note" className="text-slate-500">
              Original text is preserved verbatim
            </span>
          </div>

          {errorState && (
            <div
              role="alert"
              className="mt-4 rounded-lg border border-red-200 bg-red-50 p-3 text-sm text-red-900"
            >
              <div className="flex items-start gap-2">
                <AlertCircle
                  className="mt-0.5 h-4 w-4 shrink-0 text-red-700"
                  aria-hidden="true"
                />
                <div className="flex-1">
                  <p className="font-medium">{errorState.message}</p>
                  {errorState.retryable && (
                    <button
                      type="button"
                      onClick={() => void runAnalysis()}
                      disabled={isAnalyzing || isEmpty || isOverLimit}
                      className="mt-2 inline-flex items-center gap-1.5 rounded-md border border-red-300 bg-white px-2.5 py-1 text-xs font-semibold text-red-800 hover:bg-red-100 disabled:opacity-50"
                    >
                      <RefreshCw className="h-3.5 w-3.5" aria-hidden="true" />
                      Retry Analysis
                    </button>
                  )}
                </div>
              </div>
            </div>
          )}

          <div className="mt-4 border-t border-slate-200 pt-4">
            <button
              type="button"
              onClick={() => void runAnalysis()}
              disabled={!canSubmit}
              className="inline-flex w-full items-center justify-center gap-2 rounded-lg bg-teal-600 px-4 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-teal-500 disabled:cursor-not-allowed disabled:bg-slate-200 disabled:text-slate-500"
            >
              {isAnalyzing ? (
                <>
                  <Loader2
                    className="h-4 w-4 animate-spin"
                    aria-hidden="true"
                  />
                  Extracting &amp; Verifying...
                </>
              ) : (
                <>
                  <Sparkles className="h-4 w-4" aria-hidden="true" />
                  Analyze &amp; Verify Request
                </>
              )}
            </button>
          </div>
        </section>

        <section
          aria-labelledby="brief-output-heading"
          className="flex flex-col rounded-xl border border-slate-200 bg-white p-5 shadow-xs lg:col-span-7"
        >
          <div className="mb-4 flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 pb-4">
            <div>
              <h2
                id="brief-output-heading"
                className="text-base font-semibold text-[#0b192c]"
              >
                Verified Project Brief
              </h2>
              <p className="text-xs text-slate-600">
                Only evidence-supported statements become Confirmed scope.
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <StatusBadge status="Confirmed" />
              <StatusBadge status="Unclear" />
              <StatusBadge status="Missing" />
            </div>
          </div>

          {!result ? (
            <div
              role="status"
              aria-live="polite"
              className="flex flex-1 flex-col items-center justify-center rounded-lg border border-dashed border-slate-300 bg-slate-50/70 px-6 py-14 text-center"
            >
              <div className="mb-4 flex h-12 w-12 items-center justify-center rounded-full bg-[#0b192c]/5 text-[#0b192c]">
                <FileText className="h-6 w-6" aria-hidden="true" />
              </div>
              <h3 className="text-base font-semibold text-[#0b192c]">
                {isAnalyzing
                  ? "Verifying Requirements Against Source Evidence..."
                  : "No Verified Brief Yet"}
              </h3>
              <p className="mt-2 max-w-md text-sm leading-relaxed text-slate-600">
                Paste a client project request on the left and click{" "}
                <span className="font-semibold text-[#0b192c]">
                  Analyze &amp; Verify Request
                </span>{" "}
                to classify Confirmed, Unclear, and Missing requirements with
                exact source evidence.
              </p>
            </div>
          ) : (
            <div className="space-y-6" aria-live="polite">
              {result.verificationStatus === "VerificationIncomplete" && (
                <div
                  role="alert"
                  className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-amber-300 bg-amber-50 p-3.5 text-sm text-amber-950"
                >
                  <div className="flex items-start gap-2">
                    <ShieldAlert
                      className="mt-0.5 h-4 w-4 shrink-0 text-amber-700"
                      aria-hidden="true"
                    />
                    <span>
                      Semantic verification did not complete. No requirements were
                      promoted to Confirmed.
                    </span>
                  </div>
                  <button
                    type="button"
                    onClick={() => void runAnalysis()}
                    disabled={isAnalyzing}
                    className="inline-flex items-center gap-1.5 rounded-md border border-amber-400 bg-white px-2.5 py-1 text-xs font-semibold text-amber-900 hover:bg-amber-100"
                  >
                    <RefreshCw className="h-3.5 w-3.5" aria-hidden="true" />
                    Retry Verification
                  </button>
                </div>
              )}

              {/* Readiness Summary */}
              <div className="rounded-lg border border-slate-200 bg-[#0b192c] p-4 text-white">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="text-xs font-semibold uppercase tracking-wide text-teal-300">
                    Brief Readiness: {result.readiness.readinessState}
                  </span>
                  <span className="text-xs text-slate-300">
                    {result.metadata.model} &bull;{" "}
                    {result.metadata.totalDurationMs}ms
                  </span>
                </div>
                <p className="mt-1.5 text-sm text-slate-100">
                  {result.brief.summary}
                </p>
                <div className="mt-3 flex flex-wrap gap-2 text-xs">
                  <span className="rounded bg-emerald-900/60 px-2 py-0.5 text-emerald-200">
                    Confirmed: {result.readiness.confirmedCount}
                  </span>
                  <span className="rounded bg-amber-900/60 px-2 py-0.5 text-amber-200">
                    Unclear: {result.readiness.unclearCount}
                  </span>
                  <span className="rounded bg-red-900/60 px-2 py-0.5 text-red-200">
                    Missing: {result.readiness.missingCount}
                  </span>
                  <span className="rounded bg-slate-800 px-2 py-0.5 text-slate-200">
                    Blockers: {result.readiness.unresolvedBlockersCount}
                  </span>
                  <span className="rounded bg-slate-800 px-2 py-0.5 text-slate-200">
                    Conflicts: {result.readiness.detectedConflictsCount}
                  </span>
                </div>
              </div>

              {/* Conflicts */}
              {result.conflicts.length > 0 && (
                <div className="rounded-lg border border-amber-300 bg-amber-50 p-3.5">
                  <h3 className="flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wide text-amber-950">
                    <AlertTriangle className="h-4 w-4 text-amber-700" aria-hidden="true" />
                    Detected Conflicts ({result.conflicts.length})
                  </h3>
                  <ul className="mt-2 space-y-1.5 text-sm text-amber-950">
                    {result.conflicts.map((c) => (
                      <li key={c.id}>
                        <span className="font-semibold">{c.category}:</span>{" "}
                        {c.description}
                      </li>
                    ))}
                  </ul>
                </div>
              )}

              {/* Confirmed Deliverables */}
              <div>
                <h3 className="flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wide text-slate-500">
                  <CheckSquare className="h-4 w-4 text-emerald-700" aria-hidden="true" />
                  Confirmed Deliverables Checklist (
                  {result.brief.confirmedDeliverables.length})
                </h3>
                {result.brief.confirmedDeliverables.length === 0 ? (
                  <p className="mt-1.5 text-xs text-slate-500">
                    No confirmed deliverables established yet.
                  </p>
                ) : (
                  <ul className="mt-2 space-y-1.5">
                    {result.brief.confirmedDeliverables.map((d) => (
                      <li
                        key={d.id}
                        className="flex items-center justify-between rounded-md border border-emerald-200 bg-emerald-50/50 px-3 py-2 text-sm text-emerald-950"
                      >
                        <span className="flex items-center gap-2 font-medium">
                          <CheckCircle2
                            className="h-4 w-4 text-emerald-700"
                            aria-hidden="true"
                          />
                          {d.title}
                        </span>
                        <span className="text-xs text-emerald-800">
                          {d.category}
                        </span>
                      </li>
                    ))}
                  </ul>
                )}
              </div>

              <RequirementList
                title="Confirmed Requirements"
                items={result.classifications.confirmed}
                emptyText="No confirmed requirements yet."
              />

              <RequirementList
                title="Unclear Requirements"
                items={result.classifications.unclear}
                emptyText="No unclear requirements."
              />

              <RequirementList
                title="Missing Decisions (To Be Confirmed)"
                items={result.classifications.missing}
                emptyText="No missing decisions detected."
              />

              {result.classifications.exclusions.length > 0 && (
                <div>
                  <h3 className="flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wide text-slate-500">
                    <Ban className="h-4 w-4 text-slate-700" aria-hidden="true" />
                    Explicit Scope Exclusions (
                    {result.classifications.exclusions.length})
                  </h3>
                  <div className="mt-2 space-y-2">
                    {result.classifications.exclusions.map((ex) => (
                      <div
                        key={ex.id}
                        className="rounded-lg border border-slate-300 bg-slate-100 p-3 text-sm"
                      >
                        <div className="flex items-center justify-between gap-2">
                          <span className="font-semibold text-[#0b192c]">
                            {ex.title}
                          </span>
                          <span className="rounded bg-slate-700 px-2 py-0.5 text-xs font-semibold text-white">
                            Excluded from Deliverables
                          </span>
                        </div>
                        <p className="mt-1 text-xs text-slate-700">
                          {ex.description}
                        </p>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {result.brief.clarificationQuestions.length > 0 && (
                <div>
                  <h3 className="flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wide text-slate-500">
                    <HelpCircle className="h-4 w-4 text-teal-700" aria-hidden="true" />
                    Prioritized Client Questions (
                    {result.brief.clarificationQuestions.length})
                  </h3>
                  <ul className="mt-2 space-y-2">
                    {result.brief.clarificationQuestions.map((q) => (
                      <li
                        key={q.id}
                        className="rounded-lg border border-slate-200 bg-white p-3 text-sm"
                      >
                        <span className="inline-block rounded bg-[#0b192c] px-2 py-0.5 text-[11px] font-semibold text-white">
                          {q.priority}
                        </span>
                        <p className="mt-1.5 font-medium text-[#0b192c]">
                          {q.question}
                        </p>
                        <p className="mt-0.5 text-xs text-slate-600">
                          {q.rationale}
                        </p>
                      </li>
                    ))}
                  </ul>
                </div>
              )}
            </div>
          )}
        </section>
      </div>
    </div>
  );
}
