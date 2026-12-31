"use client";

import { useState } from "react";
import {
  Ban,
  Check,
  Copy,
  Download,
  FileText,
  Pencil,
  Printer,
  RotateCcw,
} from "lucide-react";
import type { WorkingBriefState } from "@/lib/brief/editor-state";
import {
  formatBriefAsJson,
  formatBriefAsMarkdown,
  formatDeliverablesChecklist,
  sanitizeExportFilename,
} from "@/lib/brief/export-brief";

interface BriefPreviewPanelProps {
  state: WorkingBriefState;
  onUpdateOverview: (updates: {
    title: string;
    summary: string;
    notes: string;
  }) => void;
  onToggleDeliverable: (deliverableId: string) => void;
  onResetToOriginal: () => void;
  onOpenPrintPreview?: () => void;
}

export function BriefPreviewPanel({
  state,
  onUpdateOverview,
  onToggleDeliverable,
  onResetToOriginal,
  onOpenPrintPreview,
}: BriefPreviewPanelProps) {
  const { workingBrief: brief, notes } = state;

  const [isEditing, setIsEditing] = useState(false);
  const [draftTitle, setDraftTitle] = useState(brief.title);
  const [draftSummary, setDraftSummary] = useState(brief.summary);
  const [draftNotes, setDraftNotes] = useState(notes);
  const [editError, setEditError] = useState<string | null>(null);
  const [confirmCancel, setConfirmCancel] = useState(false);
  const [confirmReset, setConfirmReset] = useState(false);

  const [copyStatus, setCopyStatus] = useState<string | null>(null);
  const [fallbackCopyText, setFallbackCopyText] = useState<string | null>(null);

  const isDirty =
    draftTitle !== brief.title ||
    draftSummary !== brief.summary ||
    draftNotes !== notes;

  function enterEditMode() {
    setDraftTitle(brief.title);
    setDraftSummary(brief.summary);
    setDraftNotes(notes);
    setEditError(null);
    setConfirmCancel(false);
    setIsEditing(true);
  }

  function handleSaveOverview() {
    if (!draftTitle.trim() || !draftSummary.trim()) {
      setEditError("Project title and overview summary cannot be empty.");
      return;
    }
    onUpdateOverview({
      title: draftTitle.trim(),
      summary: draftSummary.trim(),
      notes: draftNotes,
    });
    setIsEditing(false);
    setEditError(null);
  }

  function handleCancelClick() {
    if (isDirty) {
      setConfirmCancel(true);
    } else {
      setIsEditing(false);
    }
  }

  async function handleCopy(label: string, content: string) {
    setCopyStatus(null);
    setFallbackCopyText(null);
    try {
      if (!navigator?.clipboard?.writeText) {
        throw new Error("Clipboard unavailable");
      }
      await navigator.clipboard.writeText(content);
      setCopyStatus(label);
      setTimeout(() => setCopyStatus(null), 2500);
    } catch {
      setFallbackCopyText(content);
    }
  }

  function handleDownload(content: string, extension: "md" | "json") {
    const filename = sanitizeExportFilename(brief.title, extension);
    const mimeType =
      extension === "md"
        ? "text/markdown;charset=utf-8"
        : "application/json;charset=utf-8";
    const blob = new Blob([content], { type: mimeType });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(url);
  }

  const confirmedFunctional = brief.requirements.filter(
    (r) =>
      r.status === "Confirmed" &&
      (r.category === "Deliverable" ||
        r.category === "Feature" ||
        r.category === "Design" ||
        r.category === "Acceptance criteria" ||
        r.category === "Other")
  );
  const confirmedConstraints = brief.requirements.filter(
    (r) =>
      r.status === "Confirmed" &&
      (r.category === "Constraint" ||
        r.category === "Deadline" ||
        r.category === "Budget" ||
        r.category === "Responsibility")
  );
  const pendingDecisions = brief.requirements.filter(
    (r) => r.status === "Unclear" || r.status === "Missing"
  );
  const blockers = brief.clarificationQuestions.filter(
    (q) => q.priority === "Blocking"
  );

  return (
    <section
      aria-labelledby="brief-preview-heading"
      className="rounded-xl border border-slate-200 bg-white p-5 shadow-xs"
    >
      <div className="mb-4 flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 pb-3">
        <div className="flex items-center gap-2">
          <FileText className="h-4 w-4 text-teal-700" aria-hidden="true" />
          <h2
            id="brief-preview-heading"
            className="text-base font-semibold text-[#0b192c]"
          >
            Editable Project Brief
          </h2>
          {brief.metadata.hasHumanEdits && (
            <span className="rounded-full border border-indigo-300 bg-indigo-50 px-2 py-0.5 text-[11px] font-semibold text-indigo-900">
              Human-Edited
            </span>
          )}
        </div>

        <div className="flex flex-wrap items-center gap-1.5">
          {!isEditing && (
            <button
              type="button"
              onClick={enterEditMode}
              className="inline-flex items-center gap-1 rounded-md border border-slate-300 bg-white px-2.5 py-1 text-xs font-medium text-[#0b192c] hover:bg-slate-50"
            >
              <Pencil className="h-3.5 w-3.5" aria-hidden="true" />
              Edit Brief
            </button>
          )}
          {brief.metadata.hasHumanEdits && !confirmReset && (
            <button
              type="button"
              onClick={() => setConfirmReset(true)}
              className="inline-flex items-center gap-1 rounded-md border border-slate-300 bg-white px-2.5 py-1 text-xs font-medium text-slate-700 hover:bg-slate-50"
            >
              <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
              Reset to AI Analysis
            </button>
          )}
        </div>
      </div>

      {confirmReset && (
        <div
          role="alertdialog"
          aria-label="Confirm resetting brief to original AI analysis"
          className="mb-4 flex flex-wrap items-center justify-between gap-2 rounded-lg border border-amber-300 bg-amber-50 px-3 py-2 text-xs text-amber-950"
        >
          <span>
            Reset working brief, notes, and clarification edits back to the
            original AI analysis?
          </span>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => {
                setConfirmReset(false);
                setIsEditing(false);
                onResetToOriginal();
              }}
              className="rounded bg-amber-800 px-2.5 py-1 font-semibold text-white hover:bg-amber-900"
            >
              Confirm Reset
            </button>
            <button
              type="button"
              onClick={() => setConfirmReset(false)}
              className="rounded border border-amber-400 bg-white px-2.5 py-1 font-medium text-amber-950"
            >
              Cancel
            </button>
          </div>
        </div>
      )}

      {/* Copy & Export Toolbar */}
      <div className="mb-4 flex flex-wrap items-center gap-2 rounded-lg border border-slate-200 bg-slate-50 p-2.5">
        <button
          type="button"
          onClick={() =>
            void handleCopy("Brief copied!", formatBriefAsMarkdown(state))
          }
          className="inline-flex items-center gap-1.5 rounded-md border border-slate-300 bg-white px-2.5 py-1 text-xs font-medium text-[#0b192c] hover:bg-slate-100"
        >
          <Copy className="h-3.5 w-3.5" aria-hidden="true" />
          Copy Brief
        </button>
        <button
          type="button"
          onClick={() =>
            void handleCopy(
              "Deliverables copied!",
              formatDeliverablesChecklist(state)
            )
          }
          className="inline-flex items-center gap-1.5 rounded-md border border-slate-300 bg-white px-2.5 py-1 text-xs font-medium text-[#0b192c] hover:bg-slate-100"
        >
          <Copy className="h-3.5 w-3.5" aria-hidden="true" />
          Copy Deliverables
        </button>
        <button
          type="button"
          onClick={() =>
            handleDownload(formatBriefAsMarkdown(state), "md")
          }
          className="inline-flex items-center gap-1.5 rounded-md border border-slate-300 bg-white px-2.5 py-1 text-xs font-medium text-[#0b192c] hover:bg-slate-100"
        >
          <Download className="h-3.5 w-3.5" aria-hidden="true" />
          Download .md
        </button>
        <button
          type="button"
          onClick={() =>
            handleDownload(formatBriefAsJson(state), "json")
          }
          className="inline-flex items-center gap-1.5 rounded-md border border-slate-300 bg-white px-2.5 py-1 text-xs font-medium text-[#0b192c] hover:bg-slate-100"
        >
          <Download className="h-3.5 w-3.5" aria-hidden="true" />
          Download .json
        </button>
        {onOpenPrintPreview && (
          <button
            type="button"
            onClick={onOpenPrintPreview}
            className="inline-flex items-center gap-1.5 rounded-md border border-teal-600 bg-teal-50 px-2.5 py-1 text-xs font-semibold text-teal-900 hover:bg-teal-100"
          >
            <Printer className="h-3.5 w-3.5" aria-hidden="true" />
            Print / Save as PDF
          </button>
        )}
        {copyStatus && (
          <span
            role="status"
            className="ml-auto inline-flex items-center gap-1 text-xs font-semibold text-emerald-700"
          >
            <Check className="h-3.5 w-3.5" aria-hidden="true" />
            {copyStatus}
          </span>
        )}
      </div>

      {fallbackCopyText !== null && (
        <div className="mb-4 rounded-lg border border-amber-300 bg-amber-50 p-3 text-xs">
          <div className="mb-1.5 flex items-center justify-between">
            <span className="font-semibold text-amber-950">
              Clipboard access unavailable — copy manually below:
            </span>
            <button
              type="button"
              onClick={() => setFallbackCopyText(null)}
              className="rounded border border-amber-400 bg-white px-2 py-0.5 font-medium text-amber-950"
            >
              Close
            </button>
          </div>
          <textarea
            readOnly
            rows={5}
            value={fallbackCopyText}
            aria-label="Manual copy fallback text"
            className="w-full rounded border border-amber-300 bg-white p-2 font-mono text-xs text-[#0b192c]"
          />
        </div>
      )}

      {isEditing ? (
        <div className="mb-5 space-y-3 rounded-lg border border-teal-200 bg-teal-50/40 p-4">
          <div>
            <label
              htmlFor="brief-edit-title"
              className="block text-xs font-medium text-slate-700"
            >
              Project Title
            </label>
            <input
              id="brief-edit-title"
              type="text"
              value={draftTitle}
              onChange={(e) => setDraftTitle(e.target.value)}
              className="mt-1 w-full rounded-md border border-slate-300 bg-white px-3 py-1.5 text-sm text-[#0b192c]"
            />
          </div>
          <div>
            <label
              htmlFor="brief-edit-summary"
              className="block text-xs font-medium text-slate-700"
            >
              Project Objective &amp; Summary
            </label>
            <textarea
              id="brief-edit-summary"
              rows={3}
              value={draftSummary}
              onChange={(e) => setDraftSummary(e.target.value)}
              className="mt-1 w-full rounded-md border border-slate-300 bg-white px-3 py-1.5 text-sm text-[#0b192c]"
            />
          </div>
          <div>
            <label
              htmlFor="brief-edit-notes"
              className="block text-xs font-medium text-slate-700"
            >
              Team Notes (Human-Authored)
            </label>
            <textarea
              id="brief-edit-notes"
              rows={2}
              value={draftNotes}
              onChange={(e) => setDraftNotes(e.target.value)}
              placeholder="Add internal review notes or assumptions to verify..."
              className="mt-1 w-full rounded-md border border-slate-300 bg-white px-3 py-1.5 text-sm text-[#0b192c]"
            />
          </div>
          {editError && (
            <p role="alert" className="text-xs font-medium text-red-700">
              {editError}
            </p>
          )}
          {confirmCancel ? (
            <div className="flex items-center gap-2 text-xs">
              <span className="font-medium text-amber-900">
                Discard unsaved brief edits?
              </span>
              <button
                type="button"
                onClick={() => {
                  setConfirmCancel(false);
                  setIsEditing(false);
                }}
                className="rounded bg-amber-800 px-2.5 py-1 font-semibold text-white"
              >
                Discard
              </button>
              <button
                type="button"
                onClick={() => setConfirmCancel(false)}
                className="rounded border border-slate-300 bg-white px-2.5 py-1"
              >
                Keep Editing
              </button>
            </div>
          ) : (
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={handleSaveOverview}
                className="rounded-md bg-teal-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-teal-500"
              >
                Save Brief Changes
              </button>
              <button
                type="button"
                onClick={handleCancelClick}
                className="rounded-md border border-slate-300 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50"
              >
                Cancel
              </button>
            </div>
          )}
        </div>
      ) : (
        <div className="mb-5 space-y-2">
          <div className="text-base font-semibold text-[#0b192c]">
            {brief.title}
          </div>
          <p className="text-sm text-slate-800">{brief.summary}</p>
          {notes.trim() && (
            <div className="rounded-md border border-indigo-200 bg-indigo-50/60 px-3 py-2 text-xs text-indigo-950">
              <span className="font-semibold">Human Notes:</span> {notes}
            </div>
          )}
        </div>
      )}

      <div className="space-y-5 text-sm">
        <div>
          <h3 className="text-xs font-semibold uppercase tracking-wide text-slate-500">
            Confirmed Deliverables Checklist (
            {brief.confirmedDeliverables.length})
          </h3>
          {brief.confirmedDeliverables.length === 0 ? (
            <p className="mt-1 text-xs text-slate-500">
              No confirmed deliverables established yet.
            </p>
          ) : (
            <ul className="mt-2 space-y-1.5">
              {brief.confirmedDeliverables.map((d) => (
                <li
                  key={d.id}
                  className="flex items-center justify-between rounded-md border border-emerald-200 bg-emerald-50/60 px-3 py-2 text-emerald-950"
                >
                  <label className="flex cursor-pointer items-center gap-2 font-medium">
                    <input
                      type="checkbox"
                      checked={d.completed}
                      onChange={() => onToggleDeliverable(d.id)}
                      className="h-4 w-4 rounded border-emerald-400 text-teal-600"
                    />
                    <span className={d.completed ? "line-through opacity-70" : ""}>
                      {d.title}
                    </span>
                  </label>
                  <span className="text-xs text-emerald-800">{d.category}</span>
                </li>
              ))}
            </ul>
          )}
        </div>

        <div>
          <h3 className="text-xs font-semibold uppercase tracking-wide text-slate-500">
            Confirmed Scope &amp; Constraints (
            {confirmedFunctional.length + confirmedConstraints.length})
          </h3>
          {confirmedFunctional.length + confirmedConstraints.length === 0 ? (
            <p className="mt-1 text-xs text-slate-500">None confirmed yet.</p>
          ) : (
            <ul className="mt-1.5 list-disc space-y-1 pl-5 text-slate-700">
              {[...confirmedFunctional, ...confirmedConstraints].map((r) => (
                <li key={r.id}>
                  <span className="font-medium text-[#0b192c]">
                    [{r.category}] {r.title}:
                  </span>{" "}
                  {r.description}
                </li>
              ))}
            </ul>
          )}
        </div>

        <div>
          <h3 className="text-xs font-semibold uppercase tracking-wide text-slate-500">
            Explicit Scope Exclusions ({brief.exclusions.length})
          </h3>
          {brief.exclusions.length === 0 ? (
            <p className="mt-1 text-xs text-slate-500">
              No explicit exclusions stated.
            </p>
          ) : (
            <ul className="mt-1.5 space-y-1.5">
              {brief.exclusions.map((ex) => (
                <li
                  key={ex.id}
                  className="flex items-start gap-2 rounded-md border border-slate-200 bg-slate-100 px-3 py-2 text-xs text-slate-800"
                >
                  <Ban
                    className="mt-0.5 h-3.5 w-3.5 shrink-0 text-slate-600"
                    aria-hidden="true"
                  />
                  <span>
                    <strong>{ex.title}:</strong> {ex.description}
                  </span>
                </li>
              ))}
            </ul>
          )}
        </div>

        <div>
          <h3 className="text-xs font-semibold uppercase tracking-wide text-slate-500">
            Pending Decisions ({pendingDecisions.length})
          </h3>
          {pendingDecisions.length === 0 ? (
            <p className="mt-1 text-xs text-slate-500">No pending decisions.</p>
          ) : (
            <ul className="mt-1.5 list-disc space-y-1 pl-5 text-xs text-slate-700">
              {pendingDecisions.map((p) => (
                <li key={p.id}>
                  <span className="font-semibold text-[#0b192c]">
                    [{p.status}] {p.title}:
                  </span>{" "}
                  {p.description}
                </li>
              ))}
            </ul>
          )}
        </div>

        {blockers.length > 0 && (
          <div>
            <h3 className="text-xs font-semibold uppercase tracking-wide text-red-700">
              Known Blockers ({blockers.length})
            </h3>
            <ul className="mt-1.5 list-disc space-y-1 pl-5 text-xs text-red-900">
              {blockers.map((b) => (
                <li key={b.id}>{b.question}</li>
              ))}
            </ul>
          </div>
        )}
      </div>
    </section>
  );
}
