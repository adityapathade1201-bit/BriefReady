"use client";

import { useState } from "react";
import { FileText, Info, Lock, ShieldCheck } from "lucide-react";
import { StatusBadge } from "@/components/ui/StatusBadge";

interface WorkspaceShellProps {
  maxInputCharacters: number;
}

export function WorkspaceShell({ maxInputCharacters }: WorkspaceShellProps) {
  const [requestText, setRequestText] = useState("");
  const characterCount = requestText.length;
  const isOverLimit = characterCount > maxInputCharacters;

  return (
    <div className="mx-auto w-full max-w-6xl px-4 py-8 sm:px-6">
      <div className="mb-6 flex flex-col gap-3 rounded-xl border border-teal-200 bg-teal-50/80 p-4 text-teal-950 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex items-start gap-3">
          <Info className="mt-0.5 h-5 w-5 shrink-0 text-teal-700" aria-hidden="true" />
          <div>
            <p className="text-sm font-semibold">
              Phase 0 Foundation Workspace
            </p>
            <p className="text-sm text-teal-900">
              AI requirement extraction and source-evidence verification will be connected in Phase 1. No simulated results are generated in this phase.
            </p>
          </div>
        </div>
        <span className="inline-flex w-fit shrink-0 items-center gap-1.5 rounded-full border border-teal-300 bg-white px-3 py-1 text-xs font-medium text-teal-800">
          <Lock className="h-3.5 w-3.5" aria-hidden="true" />
          AI Engine: Phase 1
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
            placeholder="Paste client project request here (for example: scope notes, timeline expectations, budget hints, or explicit exclusions)..."
            aria-describedby="request-char-count request-phase-note"
            className="w-full flex-1 resize-y rounded-lg border border-slate-300 bg-slate-50/50 p-3.5 text-sm text-[#0b192c] placeholder:text-slate-400 focus:border-teal-600 focus:bg-white"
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

          <div className="mt-4 border-t border-slate-200 pt-4">
            <button
              type="button"
              disabled
              aria-disabled="true"
              className="inline-flex w-full cursor-not-allowed items-center justify-center gap-2 rounded-lg bg-slate-200 px-4 py-2.5 text-sm font-semibold text-slate-500"
            >
              <Lock className="h-4 w-4" aria-hidden="true" />
              Analyze Request (Available in Phase 1)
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
                Structured Brief &amp; Evidence Verification
              </h2>
              <p className="text-xs text-slate-600">
                Requirements are classified strictly by verified source evidence.
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <StatusBadge status="Confirmed" />
              <StatusBadge status="Unclear" />
              <StatusBadge status="Missing" />
            </div>
          </div>

          <div
            role="status"
            aria-live="polite"
            className="flex flex-1 flex-col items-center justify-center rounded-lg border border-dashed border-slate-300 bg-slate-50/70 px-6 py-14 text-center"
          >
            <div className="mb-4 flex h-12 w-12 items-center justify-center rounded-full bg-[#0b192c]/5 text-[#0b192c]">
              <FileText className="h-6 w-6" aria-hidden="true" />
            </div>
            <h3 className="text-base font-semibold text-[#0b192c]">
              No Brief Generated Yet
            </h3>
            <p className="mt-2 max-w-md text-sm leading-relaxed text-slate-600">
              In Phase 1, BriefReady will extract requirements from your client
              request, verify each claim against exact source quotations, and
              surface prioritized clarification questions here.
            </p>
            <div className="mt-6 flex items-center gap-2 rounded-md border border-slate-200 bg-white px-3.5 py-2 text-xs font-medium text-slate-700">
              <ShieldCheck className="h-4 w-4 text-teal-600" aria-hidden="true" />
              <span>
                Evidence gate prevents unsupported assumptions from becoming confirmed requirements
              </span>
            </div>
          </div>
        </section>
      </div>
    </div>
  );
}
