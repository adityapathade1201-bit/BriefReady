import { Fragment } from "react";
import {
  AlertTriangle,
  FileSearch,
  HelpCircle,
  MessageSquareText,
  ShieldCheck,
} from "lucide-react";
import { StatusBadge } from "@/components/ui/StatusBadge";
import type {
  ClarificationSourceDocument,
  ExtractedRequirement,
  OriginalProjectRequest,
  SourceEvidence,
} from "@/types/brief";

interface SourceEvidenceInspectorProps {
  originalRequest: OriginalProjectRequest;
  clarificationSources?: readonly ClarificationSourceDocument[];
  selectedRequirement: ExtractedRequirement | null;
}

interface TextSegment {
  text: string;
  highlighted: boolean;
}

function buildHighlightedSegments(
  rawText: string,
  evidence: readonly SourceEvidence[]
): TextSegment[] {
  const validRanges = evidence
    .filter(
      (ev) =>
        ev.startOffset >= 0 &&
        ev.endOffset <= rawText.length &&
        ev.endOffset > ev.startOffset &&
        rawText.slice(ev.startOffset, ev.endOffset) === ev.quotation
    )
    .map((ev) => ({ start: ev.startOffset, end: ev.endOffset }))
    .sort((a, b) => a.start - b.start);

  if (validRanges.length === 0) {
    return [{ text: rawText, highlighted: false }];
  }

  const merged: Array<{ start: number; end: number }> = [];
  for (const range of validRanges) {
    const prev = merged[merged.length - 1];
    if (prev && range.start <= prev.end) {
      prev.end = Math.max(prev.end, range.end);
    } else {
      merged.push({ ...range });
    }
  }

  const segments: TextSegment[] = [];
  let cursor = 0;

  for (const range of merged) {
    if (range.start > cursor) {
      segments.push({
        text: rawText.slice(cursor, range.start),
        highlighted: false,
      });
    }
    segments.push({
      text: rawText.slice(range.start, range.end),
      highlighted: true,
    });
    cursor = range.end;
  }

  if (cursor < rawText.length) {
    segments.push({
      text: rawText.slice(cursor),
      highlighted: false,
    });
  }

  return segments;
}

function countOccurrences(text: string, sub: string): number {
  if (!sub) return 0;
  let count = 0;
  let pos = 0;
  while ((pos = text.indexOf(sub, pos)) !== -1) {
    count += 1;
    pos += sub.length;
  }
  return count;
}

export function SourceEvidenceInspector({
  originalRequest,
  clarificationSources = [],
  selectedRequirement,
}: SourceEvidenceInspectorProps) {
  const originalEvidence =
    selectedRequirement?.evidence.filter(
      (ev) => ev.sourceId === originalRequest.sourceId
    ) ?? [];

  const hasRepeatedOriginal = originalEvidence.some(
    (ev) => countOccurrences(originalRequest.rawText, ev.quotation) > 1
  );

  const originalSegments =
    originalEvidence.length > 0 && !hasRepeatedOriginal
      ? buildHighlightedSegments(originalRequest.rawText, originalEvidence)
      : [{ text: originalRequest.rawText, highlighted: false }];

  // Find clarification source documents referenced by the selected requirement (or show all registered)
  const relevantClarificationSources = clarificationSources.filter((doc) =>
    selectedRequirement
      ? selectedRequirement.evidence.some((ev) => ev.sourceId === doc.sourceId)
      : true
  );

  return (
    <section
      aria-labelledby="evidence-inspector-heading"
      className="rounded-xl border border-slate-200 bg-white p-5 shadow-xs"
    >
      <div className="mb-3 flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 pb-3">
        <div className="flex items-center gap-2">
          <FileSearch className="h-4 w-4 text-teal-700" aria-hidden="true" />
          <h2
            id="evidence-inspector-heading"
            className="text-sm font-semibold text-[#0b192c]"
          >
            Source Evidence Inspector
          </h2>
        </div>
        {selectedRequirement && (
          <StatusBadge status={selectedRequirement.status} />
        )}
      </div>

      {!selectedRequirement ? (
        <p className="text-xs text-slate-600">
          Select any requirement card to inspect its verified source quotation
          and character offsets across the original request and client
          clarifications.
        </p>
      ) : (
        <div className="mb-4 space-y-2 rounded-lg border border-slate-200 bg-slate-50 p-3 text-xs">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="font-semibold text-[#0b192c]">
              {selectedRequirement.title}
            </span>
            <div className="flex flex-wrap items-center gap-1.5">
              <span className="rounded border border-slate-200 bg-white px-2 py-0.5 font-medium text-slate-700">
                Origin: {selectedRequirement.origin}
              </span>
              <span className="inline-flex items-center gap-1 rounded border border-slate-200 bg-white px-2 py-0.5 font-medium text-slate-700">
                <ShieldCheck
                  className="h-3.5 w-3.5 text-teal-600"
                  aria-hidden="true"
                />
                {selectedRequirement.verificationResult}
              </span>
            </div>
          </div>
          <p className="text-slate-700">{selectedRequirement.description}</p>

          {selectedRequirement.evidence.length === 0 ? (
            <div className="flex items-start gap-1.5 rounded border border-red-200 bg-red-50 px-2.5 py-2 text-red-900">
              <HelpCircle
                className="mt-0.5 h-3.5 w-3.5 shrink-0"
                aria-hidden="true"
              />
              <span>
                No supporting source quotation exists in the original client
                request or clarification answers.
              </span>
            </div>
          ) : hasRepeatedOriginal ? (
            <div className="flex items-start gap-1.5 rounded border border-amber-300 bg-amber-50 px-2.5 py-2 text-amber-950">
              <AlertTriangle
                className="mt-0.5 h-3.5 w-3.5 shrink-0"
                aria-hidden="true"
              />
              <span>
                This quotation appears multiple times in the original request.
                Exact source occurrence is ambiguous and is not highlighted
                arbitrarily.
              </span>
            </div>
          ) : (
            <ul className="space-y-1">
              {selectedRequirement.evidence.map((ev, idx) => (
                <li
                  key={`${selectedRequirement.id}-insp-${idx}`}
                  className="rounded border border-teal-200 bg-teal-50/70 px-2.5 py-1.5 text-teal-950"
                >
                  <span className="font-semibold">
                    {ev.sourceType === "clarification_answer"
                      ? "Clarification Answer"
                      : "Original Request"}
                    :
                  </span>{" "}
                  &ldquo;{ev.quotation}&rdquo;{" "}
                  <span className="font-mono text-teal-800">
                    [offsets {ev.startOffset}..{ev.endOffset}]
                  </span>
                </li>
              ))}
            </ul>
          )}
        </div>
      )}

      <div className="space-y-4">
        <div>
          <div className="mb-1.5 text-[11px] font-semibold uppercase tracking-wide text-slate-500">
            Immutable Original Client Request ({originalRequest.sourceId})
          </div>
          <div
            tabIndex={0}
            aria-label="Original client request with highlighted evidence"
            className="max-h-48 overflow-y-auto whitespace-pre-wrap rounded-lg border border-slate-200 bg-slate-50 p-3.5 text-sm leading-relaxed text-[#0b192c]"
          >
            {originalSegments.map((seg, index) =>
              seg.highlighted ? (
                <mark
                  key={`orig-seg-${index}`}
                  className="rounded bg-teal-200/80 px-0.5 font-medium text-[#06101e]"
                >
                  {seg.text}
                </mark>
              ) : (
                <Fragment key={`orig-seg-${index}`}>{seg.text}</Fragment>
              )
            )}
          </div>
        </div>

        {relevantClarificationSources.map((doc) => {
          const docEvidence =
            selectedRequirement?.evidence.filter(
              (ev) => ev.sourceId === doc.sourceId
            ) ?? [];
          const docSegments =
            docEvidence.length > 0
              ? buildHighlightedSegments(doc.rawText, docEvidence)
              : [{ text: doc.rawText, highlighted: false }];

          return (
            <div key={doc.sourceId}>
              <div className="mb-1.5 flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wide text-teal-800">
                <MessageSquareText className="h-3.5 w-3.5" aria-hidden="true" />
                Client Clarification Answer ({doc.sourceId})
              </div>
              <div
                tabIndex={0}
                aria-label={`Clarification answer ${doc.sourceId}`}
                className="max-h-36 overflow-y-auto whitespace-pre-wrap rounded-lg border border-teal-200 bg-teal-50/40 p-3 text-sm leading-relaxed text-[#0b192c]"
              >
                {docSegments.map((seg, index) =>
                  seg.highlighted ? (
                    <mark
                      key={`${doc.sourceId}-seg-${index}`}
                      className="rounded bg-teal-200/80 px-0.5 font-medium text-[#06101e]"
                    >
                      {seg.text}
                    </mark>
                  ) : (
                    <Fragment key={`${doc.sourceId}-seg-${index}`}>
                      {seg.text}
                    </Fragment>
                  )
                )}
              </div>
            </div>
          );
        })}
      </div>
    </section>
  );
}
