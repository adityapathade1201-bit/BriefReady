"use client";

import { useState } from "react";
import { History, RotateCcw, Save } from "lucide-react";
import {
  compareVersionSnapshots,
  type BriefVersionSnapshot,
} from "@/lib/brief/editor-state";

interface VersionHistoryPanelProps {
  versions: readonly BriefVersionSnapshot[];
  onSaveRevision: () => void;
  onRestoreVersion: (versionNumber: number) => void;
}

export function VersionHistoryPanel({
  versions,
  onSaveRevision,
  onRestoreVersion,
}: VersionHistoryPanelProps) {
  const [selectedLeft, setSelectedLeft] = useState<number>(
    versions[0]?.versionNumber ?? 1
  );
  const [selectedRight, setSelectedRight] = useState<number>(
    versions[versions.length - 1]?.versionNumber ?? 1
  );
  const [confirmRestoreVersion, setConfirmRestoreVersion] = useState<
    number | null
  >(null);

  const leftSnapshot =
    versions.find((v) => v.versionNumber === selectedLeft) ?? versions[0];
  const rightSnapshot =
    versions.find((v) => v.versionNumber === selectedRight) ??
    versions[versions.length - 1];

  const diff =
    leftSnapshot && rightSnapshot
      ? compareVersionSnapshots(leftSnapshot, rightSnapshot)
      : null;

  return (
    <section
      aria-labelledby="version-history-heading"
      className="rounded-xl border border-slate-200 bg-white p-5 shadow-xs"
    >
      <div className="mb-4 flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 pb-3">
        <div className="flex items-center gap-2">
          <History className="h-4 w-4 text-teal-700" aria-hidden="true" />
          <h2
            id="version-history-heading"
            className="text-base font-semibold text-[#0b192c]"
          >
            Session Version History ({versions.length})
          </h2>
        </div>

        <button
          type="button"
          onClick={onSaveRevision}
          className="inline-flex items-center gap-1.5 rounded-md border border-slate-300 bg-white px-2.5 py-1 text-xs font-medium text-[#0b192c] hover:bg-slate-50"
        >
          <Save className="h-3.5 w-3.5" aria-hidden="true" />
          Save Revision
        </button>
      </div>

      {confirmRestoreVersion !== null && (
        <div
          role="alertdialog"
          aria-label="Confirm restoring brief version"
          className="mb-4 flex flex-wrap items-center justify-between gap-2 rounded-lg border border-amber-300 bg-amber-50 px-3 py-2 text-xs text-amber-950"
        >
          <span>
            Restore brief state from version{" "}
            <strong>v{confirmRestoreVersion}</strong>?
          </span>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => {
                onRestoreVersion(confirmRestoreVersion);
                setConfirmRestoreVersion(null);
              }}
              className="rounded bg-amber-800 px-2.5 py-1 font-semibold text-white"
            >
              Confirm Restore
            </button>
            <button
              type="button"
              onClick={() => setConfirmRestoreVersion(null)}
              className="rounded border border-amber-400 bg-white px-2.5 py-1"
            >
              Cancel
            </button>
          </div>
        </div>
      )}

      {versions.length > 1 && diff && (
        <div className="mb-4 rounded-lg border border-slate-200 bg-slate-50 p-3 text-xs">
          <div className="flex flex-col gap-2 sm:flex-row sm:flex-wrap sm:items-center">
            <span className="font-semibold text-[#0b192c]">Compare:</span>
            <select
              aria-label="Older version to compare"
              value={leftSnapshot?.versionNumber}
              onChange={(e) => setSelectedLeft(Number(e.target.value))}
              className="w-full min-w-0 max-w-full rounded border border-slate-300 bg-white px-2 py-1 sm:w-auto"
            >
              {versions.map((v) => (
                <option key={`l-${v.versionNumber}`} value={v.versionNumber}>
                  v{v.versionNumber} — {v.description}
                </option>
              ))}
            </select>
            <span>to</span>
            <select
              aria-label="Newer version to compare"
              value={rightSnapshot?.versionNumber}
              onChange={(e) => setSelectedRight(Number(e.target.value))}
              className="w-full min-w-0 max-w-full rounded border border-slate-300 bg-white px-2 py-1 sm:w-auto"
            >
              {versions.map((v) => (
                <option key={`r-${v.versionNumber}`} value={v.versionNumber}>
                  v{v.versionNumber} — {v.description}
                </option>
              ))}
            </select>
          </div>
          <div className="mt-2 text-slate-700">
            Score delta:{" "}
            <strong>
              {diff.scoreDelta >= 0 ? `+${diff.scoreDelta}%` : `${diff.scoreDelta}%`}
            </strong>{" "}
            &bull; Resolved questions: <strong>{diff.resolvedQuestionsCount}</strong>{" "}
            &bull; Newly confirmed:{" "}
            <strong>
              {diff.newlyConfirmed.length > 0
                ? diff.newlyConfirmed.join(", ")
                : "None"}
            </strong>
          </div>
        </div>
      )}

      <ul className="max-h-56 space-y-2 overflow-y-auto text-xs">
        {[...versions].reverse().map((v) => (
          <li
            key={v.versionNumber}
            className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-slate-200 bg-slate-50/50 px-3 py-2"
          >
            <div>
              <span className="font-semibold text-[#0b192c]">
                v{v.versionNumber}
              </span>{" "}
              <span className="text-slate-700">{v.description}</span>
              <div className="text-[11px] text-slate-500">
                {new Date(v.timestamp).toLocaleTimeString()} &bull; Readiness:{" "}
                {v.explainableReadiness.readinessScore}% (
                {v.explainableReadiness.readinessStatus})
              </div>
            </div>

            <button
              type="button"
              onClick={() => setConfirmRestoreVersion(v.versionNumber)}
              className="inline-flex items-center gap-1 rounded border border-slate-300 bg-white px-2 py-1 font-medium text-slate-700 hover:bg-slate-100"
            >
              <RotateCcw className="h-3 w-3" aria-hidden="true" />
              Restore
            </button>
          </li>
        ))}
      </ul>
    </section>
  );
}
