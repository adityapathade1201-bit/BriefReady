"use client";

import { useState } from "react";
import { Ban, Eye } from "lucide-react";
import { StatusBadge } from "@/components/ui/StatusBadge";
import type { ExtractedRequirement } from "@/types/brief";

export type RequirementFilter =
  | "All"
  | "Confirmed"
  | "Unclear"
  | "Missing"
  | "Exclusions";

interface RequirementReviewListProps {
  confirmed: readonly ExtractedRequirement[];
  unclear: readonly ExtractedRequirement[];
  missing: readonly ExtractedRequirement[];
  exclusions: readonly ExtractedRequirement[];
  selectedRequirementId: string | null;
  onSelectRequirement: (req: ExtractedRequirement) => void;
}

export function RequirementReviewList({
  confirmed,
  unclear,
  missing,
  exclusions,
  selectedRequirementId,
  onSelectRequirement,
}: RequirementReviewListProps) {
  const [activeFilter, setActiveFilter] = useState<RequirementFilter>("All");

  const allItems = [...confirmed, ...unclear, ...missing, ...exclusions];

  const counts: Record<RequirementFilter, number> = {
    All: allItems.length,
    Confirmed: confirmed.length,
    Unclear: unclear.length,
    Missing: missing.length,
    Exclusions: exclusions.length,
  };

  const filteredItems: readonly ExtractedRequirement[] = (() => {
    switch (activeFilter) {
      case "Confirmed":
        return confirmed;
      case "Unclear":
        return unclear;
      case "Missing":
        return missing;
      case "Exclusions":
        return exclusions;
      case "All":
      default:
        return allItems;
    }
  })();

  const filterOrder: RequirementFilter[] = [
    "All",
    "Confirmed",
    "Unclear",
    "Missing",
    "Exclusions",
  ];

  return (
    <section
      aria-labelledby="requirement-review-heading"
      className="rounded-xl border border-slate-200 bg-white p-5 shadow-xs"
    >
      <div className="mb-4 flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 pb-3">
        <div>
          <h2
            id="requirement-review-heading"
            className="text-base font-semibold text-[#0b192c]"
          >
            Requirement Review
          </h2>
          <p className="text-xs text-slate-600">
            Filter by verification status and select any item to inspect its
            source evidence.
          </p>
        </div>

        <div
          role="group"
          aria-label="Filter requirements by status"
          className="flex flex-wrap gap-1.5"
        >
          {filterOrder.map((filter) => {
            const isSelected = activeFilter === filter;
            return (
              <button
                key={filter}
                type="button"
                aria-pressed={isSelected}
                onClick={() => setActiveFilter(filter)}
                className={`rounded-lg px-2.5 py-1 text-xs font-medium transition-colors ${
                  isSelected
                    ? "bg-[#0b192c] text-white"
                    : "border border-slate-200 bg-slate-50 text-slate-700 hover:bg-slate-100"
                }`}
              >
                {filter} ({counts[filter]})
              </button>
            );
          })}
        </div>
      </div>

      {filteredItems.length === 0 ? (
        <div
          role="status"
          className="rounded-lg border border-dashed border-slate-300 bg-slate-50/70 px-4 py-8 text-center text-sm text-slate-600"
        >
          No requirements in the <strong>{activeFilter}</strong> view.
        </div>
      ) : (
        <div className="space-y-3">
          {filteredItems.map((req) => {
            const isSelected = selectedRequirementId === req.id;
            const isExclusion = req.category === "Exclusion";

            return (
              <article
                key={req.id}
                className={`rounded-lg border p-3.5 transition-colors ${
                  isSelected
                    ? "border-teal-600 bg-teal-50/40 ring-1 ring-teal-600"
                    : "border-slate-200 bg-slate-50/50 hover:border-slate-300"
                }`}
              >
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <h3 className="text-sm font-semibold text-[#0b192c]">
                    {req.title}
                  </h3>
                  <div className="flex flex-wrap items-center gap-1.5">
                    {isExclusion && (
                      <span className="inline-flex items-center gap-1 rounded-full border border-slate-400 bg-slate-200 px-2 py-0.5 text-[11px] font-semibold text-slate-900">
                        <Ban className="h-3 w-3" aria-hidden="true" />
                        Exclusion
                      </span>
                    )}
                    <span className="rounded-full border border-slate-300 bg-white px-2 py-0.5 text-xs font-medium text-slate-700">
                      {req.category}
                    </span>
                    <StatusBadge status={req.status} />
                  </div>
                </div>

                <p className="mt-1.5 text-sm text-slate-700">
                  {req.description}
                </p>

                <div className="mt-3 flex flex-wrap items-center justify-between gap-2">
                  <span className="text-xs text-slate-500">
                    {req.evidence.length > 0
                      ? `Source: "${req.evidence[0].quotation}"`
                      : "No supporting source quotation"}
                  </span>

                  <button
                    type="button"
                    aria-pressed={isSelected}
                    onClick={() => onSelectRequirement(req)}
                    className={`inline-flex items-center gap-1.5 rounded-md px-2.5 py-1 text-xs font-semibold transition-colors ${
                      isSelected
                        ? "bg-teal-700 text-white"
                        : "border border-slate-300 bg-white text-[#0b192c] hover:bg-slate-100"
                    }`}
                  >
                    <Eye className="h-3.5 w-3.5" aria-hidden="true" />
                    {isSelected ? "Inspecting Evidence" : "Inspect Evidence"}
                  </button>
                </div>
              </article>
            );
          })}
        </div>
      )}
    </section>
  );
}
