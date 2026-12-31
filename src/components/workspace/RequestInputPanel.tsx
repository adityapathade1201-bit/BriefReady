"use client";

import { useState } from "react";
import {
  AlertCircle,
  Loader2,
  PlayCircle,
  RefreshCw,
  Shield,
  Sparkles,
  Trash2,
} from "lucide-react";
import { DEMO_SCENARIOS, type DemoScenario } from "@/lib/demo/scenarios";

interface RequestInputPanelProps {
  requestText: string;
  maxInputCharacters: number;
  isAnalyzing: boolean;
  hasResult: boolean;
  errorState: { message: string; retryable: boolean } | null;
  onChangeText: (value: string) => void;
  onAnalyze: () => void;
  onClearAll: () => void;
  onLoadOfflineDemo?: (scenario: DemoScenario) => void;
}

export function RequestInputPanel({
  requestText,
  maxInputCharacters,
  isAnalyzing,
  hasResult,
  errorState,
  onChangeText,
  onAnalyze,
  onClearAll,
  onLoadOfflineDemo,
}: RequestInputPanelProps) {
  const [confirmingClear, setConfirmingClear] = useState(false);
  const [selectedScenarioId, setSelectedScenarioId] = useState<string>(
    DEMO_SCENARIOS[0].id
  );

  const selectedScenario =
    DEMO_SCENARIOS.find((s) => s.id === selectedScenarioId) ?? DEMO_SCENARIOS[0];

  const characterCount = requestText.length;
  const isEmpty = requestText.trim().length === 0;
  const isOverLimit = characterCount > maxInputCharacters;
  const canSubmit = !isAnalyzing && !isEmpty && !isOverLimit;

  function handleLoadExample() {
    if (isAnalyzing) return;
    setConfirmingClear(false);
    onChangeText(selectedScenario.rawText);
  }

  function handleViewOfflineDemo() {
    if (isAnalyzing || !onLoadOfflineDemo) return;
    setConfirmingClear(false);
    onLoadOfflineDemo(selectedScenario);
  }

  function handleRequestClear() {
    if (isAnalyzing) return;
    if (!isEmpty || hasResult) {
      setConfirmingClear(true);
    }
  }

  function handleConfirmClear() {
    setConfirmingClear(false);
    onClearAll();
  }

  return (
    <section
      aria-labelledby="client-request-heading"
      className="flex flex-col rounded-xl border border-slate-200 bg-white p-5 shadow-xs"
    >
      <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
        <div>
          <h1
            id="client-request-heading"
            className="text-base font-semibold text-[#0b192c]"
          >
            Client Project Request
          </h1>
          <p className="text-xs text-slate-600">
            Paste raw client notes, emails, or scope descriptions.
          </p>
        </div>
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={handleLoadExample}
            disabled={isAnalyzing}
            className="rounded-md border border-slate-300 bg-slate-50 px-2.5 py-1 text-xs font-medium text-[#0b192c] transition-colors hover:bg-slate-100 disabled:cursor-not-allowed disabled:opacity-50"
          >
            Load Example
          </button>
          {(!isEmpty || hasResult) && !confirmingClear && (
            <button
              type="button"
              onClick={handleRequestClear}
              disabled={isAnalyzing}
              aria-label="Clear request"
              className="inline-flex items-center gap-1 rounded-md border border-slate-300 bg-white px-2.5 py-1 text-xs font-medium text-slate-700 transition-colors hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-50"
            >
              <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
              Clear
            </button>
          )}
        </div>
      </div>

      {confirmingClear && (
        <div
          role="alertdialog"
          aria-label="Confirm clearing project request"
          className="mb-3 flex flex-wrap items-center justify-between gap-2 rounded-lg border border-amber-300 bg-amber-50 px-3 py-2 text-xs text-amber-950"
        >
          <span className="font-medium">
            Clear the current request and any verification results?
          </span>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={handleConfirmClear}
              className="rounded bg-amber-800 px-2.5 py-1 font-semibold text-white hover:bg-amber-900"
            >
              Confirm Clear
            </button>
            <button
              type="button"
              onClick={() => setConfirmingClear(false)}
              className="rounded border border-amber-400 bg-white px-2.5 py-1 font-medium text-amber-950 hover:bg-amber-100"
            >
              Cancel
            </button>
          </div>
        </div>
      )}

      <div className="mb-3 rounded-lg border border-slate-200 bg-slate-50 p-2.5 text-xs">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <label
            htmlFor="demo-scenario-select"
            className="font-semibold text-[#0b192c]"
          >
            Demo Scenarios:
          </label>
          <select
            id="demo-scenario-select"
            value={selectedScenarioId}
            disabled={isAnalyzing}
            onChange={(e) => setSelectedScenarioId(e.target.value)}
            className="w-full min-w-0 max-w-full flex-1 rounded border border-slate-300 bg-white px-2 py-1 text-xs text-[#0b192c]"
          >
            {DEMO_SCENARIOS.map((sc) => (
              <option key={sc.id} value={sc.id}>
                {sc.label}
              </option>
            ))}
          </select>
          {onLoadOfflineDemo && (
            <button
              type="button"
              onClick={handleViewOfflineDemo}
              disabled={isAnalyzing}
              className="inline-flex items-center gap-1 rounded border border-teal-600 bg-white px-2 py-1 font-semibold text-teal-800 hover:bg-teal-50 disabled:opacity-50"
            >
              <PlayCircle className="h-3.5 w-3.5" aria-hidden="true" />
              View Offline Demo
            </button>
          )}
        </div>
        <p className="mt-1 text-[11px] text-slate-600">
          {selectedScenario.subtitle}. Loading text does not call Gemini.
        </p>
      </div>

      <label htmlFor="client-request-input" className="sr-only">
        Client project request text
      </label>

      <textarea
        id="client-request-input"
        name="clientRequest"
        rows={10}
        value={requestText}
        onChange={(event) => {
          setConfirmingClear(false);
          onChangeText(event.target.value);
        }}
        disabled={isAnalyzing}
        placeholder="Paste client project request here (for example: deliverables, features, timeline expectations, budget hints, or explicit exclusions)..."
        aria-describedby="request-char-count request-privacy-note"
        className="w-full resize-y rounded-lg border border-slate-300 bg-slate-50/50 p-3.5 text-sm leading-relaxed text-[#0b192c] placeholder:text-slate-400 focus:border-teal-600 focus:bg-white disabled:cursor-not-allowed disabled:opacity-70"
      />

      <div className="mt-2.5 flex flex-wrap items-center justify-between gap-2 text-xs">
        <span
          id="request-char-count"
          className={
            isOverLimit ? "font-semibold text-red-700" : "text-slate-600"
          }
        >
          {characterCount.toLocaleString()} /{" "}
          {maxInputCharacters.toLocaleString()} characters
        </span>
        {isOverLimit && (
          <span className="font-medium text-red-700">
            Exceeds maximum length
          </span>
        )}
      </div>

      {errorState && (
        <div
          role="alert"
          className="mt-3 rounded-lg border border-red-200 bg-red-50 p-3 text-sm text-red-900"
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
                  onClick={onAnalyze}
                  disabled={!canSubmit}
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
          onClick={onAnalyze}
          disabled={!canSubmit}
          className="inline-flex w-full items-center justify-center gap-2 rounded-lg bg-teal-600 px-4 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-teal-500 disabled:cursor-not-allowed disabled:bg-slate-200 disabled:text-slate-500"
        >
          {isAnalyzing ? (
            <>
              <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
              Extracting &amp; Verifying...
            </>
          ) : (
            <>
              <Sparkles className="h-4 w-4" aria-hidden="true" />
              Analyze &amp; Verify Request
            </>
          )}
        </button>

        <p
          id="request-privacy-note"
          className="mt-2.5 flex items-start gap-1.5 text-[11px] leading-relaxed text-slate-500"
        >
          <Shield
            className="mt-0.5 h-3.5 w-3.5 shrink-0 text-slate-400"
            aria-hidden="true"
          />
          <span>
            Avoid entering secrets or sensitive personal data. Requests are sent
            server-side to Google Gemini for live analysis and are not persisted
            by BriefReady.
          </span>
        </p>
      </div>
    </section>
  );
}
