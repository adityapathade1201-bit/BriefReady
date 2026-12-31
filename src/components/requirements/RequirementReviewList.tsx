"use client";

import { useState } from "react";
import {
  Ban,
  Eye,
  Pencil,
  Plus,
  RotateCcw,
  Search,
  Trash2,
  UserCheck,
} from "lucide-react";
import { StatusBadge } from "@/components/ui/StatusBadge";
import { REQUIREMENT_CATEGORIES } from "@/schemas/brief";
import type { ExtractedRequirement, RequirementCategory } from "@/types/brief";

export type RequirementFilter =
  | "All"
  | "Confirmed"
  | "Unclear"
  | "Missing"
  | "Exclusions";

interface RequirementReviewListProps {
  requirements: readonly ExtractedRequirement[];
  exclusions: readonly ExtractedRequirement[];
  originalRequirementIds: ReadonlySet<string>;
  selectedRequirementId: string | null;
  onSelectRequirement: (req: ExtractedRequirement) => void;
  onEditRequirement: (
    reqId: string,
    updates: { title: string; description: string }
  ) => void;
  onRestoreRequirement: (reqId: string) => void;
  onAddManualRequirement: (input: {
    title: string;
    description: string;
    category: RequirementCategory;
  }) => void;
  onRemoveManualRequirement: (reqId: string) => void;
}

export function RequirementReviewList({
  requirements,
  exclusions,
  originalRequirementIds,
  selectedRequirementId,
  onSelectRequirement,
  onEditRequirement,
  onRestoreRequirement,
  onAddManualRequirement,
  onRemoveManualRequirement,
}: RequirementReviewListProps) {
  const [activeFilter, setActiveFilter] = useState<RequirementFilter>("All");
  const [searchQuery, setSearchQuery] = useState("");
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editTitle, setEditTitle] = useState("");
  const [editDescription, setEditDescription] = useState("");
  const [editError, setEditError] = useState<string | null>(null);

  const [showAddForm, setShowAddForm] = useState(false);
  const [newTitle, setNewTitle] = useState("");
  const [newDescription, setNewDescription] = useState("");
  const [newCategory, setNewCategory] =
    useState<RequirementCategory>("Feature");
  const [addError, setAddError] = useState<string | null>(null);

  const confirmed = requirements.filter((r) => r.status === "Confirmed");
  const unclear = requirements.filter((r) => r.status === "Unclear");
  const missing = requirements.filter((r) => r.status === "Missing");
  const allItems = [...confirmed, ...unclear, ...missing, ...exclusions];

  const counts: Record<RequirementFilter, number> = {
    All: allItems.length,
    Confirmed: confirmed.length,
    Unclear: unclear.length,
    Missing: missing.length,
    Exclusions: exclusions.length,
  };

  const normalizedSearch = searchQuery.trim().toLowerCase();
  const baseFilteredItems: readonly ExtractedRequirement[] = (() => {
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

  const filteredItems = normalizedSearch
    ? baseFilteredItems.filter(
        (r) =>
          r.title.toLowerCase().includes(normalizedSearch) ||
          r.description.toLowerCase().includes(normalizedSearch) ||
          r.category.toLowerCase().includes(normalizedSearch)
      )
    : baseFilteredItems;

  function startEditing(req: ExtractedRequirement) {
    setEditingId(req.id);
    setEditTitle(req.title);
    setEditDescription(req.description);
    setEditError(null);
  }

  function saveEdit(reqId: string) {
    if (!editTitle.trim() || !editDescription.trim()) {
      setEditError("Both requirement title and description are required.");
      return;
    }
    onEditRequirement(reqId, {
      title: editTitle.trim(),
      description: editDescription.trim(),
    });
    setEditingId(null);
    setEditError(null);
  }

  function handleAddSubmit() {
    if (!newTitle.trim() || !newDescription.trim()) {
      setAddError("Please enter both a title and description.");
      return;
    }
    onAddManualRequirement({
      title: newTitle.trim(),
      description: newDescription.trim(),
      category: newCategory,
    });
    setNewTitle("");
    setNewDescription("");
    setAddError(null);
    setShowAddForm(false);
  }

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
            Requirement Review &amp; Editor
          </h2>
          <p className="text-xs text-slate-600">
            Edit statements, add manual items (pending evidence), or inspect
            source quotations.
          </p>
        </div>

        <button
          type="button"
          onClick={() => {
            setShowAddForm((prev) => !prev);
            setAddError(null);
          }}
          className="inline-flex items-center gap-1.5 rounded-lg border border-teal-600 bg-teal-50 px-3 py-1.5 text-xs font-semibold text-teal-900 hover:bg-teal-100"
        >
          <Plus className="h-3.5 w-3.5" aria-hidden="true" />
          Add Requirement
        </button>
      </div>

      {showAddForm && (
        <div className="mb-4 rounded-lg border border-teal-200 bg-teal-50/40 p-4">
          <h3 className="text-xs font-semibold uppercase tracking-wide text-teal-900">
            Add Manual Requirement (Human-Added &bull; Pending Evidence)
          </h3>
          <div className="mt-2.5 space-y-2.5">
            <div>
              <label
                htmlFor="manual-req-title"
                className="block text-xs font-medium text-slate-700"
              >
                Requirement Title
              </label>
              <input
                id="manual-req-title"
                type="text"
                value={newTitle}
                onChange={(e) => setNewTitle(e.target.value)}
                placeholder="e.g., Admin CSV export"
                className="mt-1 w-full rounded-md border border-slate-300 bg-white px-3 py-1.5 text-sm text-[#0b192c]"
              />
            </div>
            <div>
              <label
                htmlFor="manual-req-desc"
                className="block text-xs font-medium text-slate-700"
              >
                Description
              </label>
              <textarea
                id="manual-req-desc"
                rows={2}
                value={newDescription}
                onChange={(e) => setNewDescription(e.target.value)}
                placeholder="Describe the requirement..."
                className="mt-1 w-full rounded-md border border-slate-300 bg-white px-3 py-1.5 text-sm text-[#0b192c]"
              />
            </div>
            <div>
              <label
                htmlFor="manual-req-cat"
                className="block text-xs font-medium text-slate-700"
              >
                Category
              </label>
              <select
                id="manual-req-cat"
                value={newCategory}
                onChange={(e) =>
                  setNewCategory(e.target.value as RequirementCategory)
                }
                className="mt-1 rounded-md border border-slate-300 bg-white px-2.5 py-1.5 text-xs text-[#0b192c]"
              >
                {REQUIREMENT_CATEGORIES.filter((c) => c !== "Exclusion").map(
                  (cat) => (
                    <option key={cat} value={cat}>
                      {cat}
                    </option>
                  )
                )}
              </select>
            </div>
            {addError && (
              <p role="alert" className="text-xs font-medium text-red-700">
                {addError}
              </p>
            )}
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={handleAddSubmit}
                className="rounded-md bg-teal-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-teal-500"
              >
                Save Manual Requirement
              </button>
              <button
                type="button"
                onClick={() => setShowAddForm(false)}
                className="rounded-md border border-slate-300 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50"
              >
                Cancel
              </button>
            </div>
          </div>
        </div>
      )}

      <div className="mb-3 flex flex-col gap-2.5">
        <div className="relative">
          <Search
            className="pointer-events-none absolute left-2.5 top-2.5 h-3.5 w-3.5 text-slate-400"
            aria-hidden="true"
          />
          <input
            type="search"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            aria-label="Search requirements"
            placeholder="Search requirements by keyword or category..."
            className="w-full rounded-lg border border-slate-200 bg-[#F7F8F6] py-1.5 pl-8 pr-3 text-xs text-[#0B192C] placeholder:text-slate-400 focus:border-[#0D897B] focus:bg-white"
          />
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
            const isEditing = editingId === req.id;
            const canRestore =
              req.origin === "human-edited" && originalRequirementIds.has(req.id);

            return (
              <article
                key={req.id}
                className={`rounded-lg border p-3.5 transition-colors ${
                  isSelected
                    ? "border-teal-600 bg-teal-50/40 ring-1 ring-teal-600"
                    : "border-slate-200 bg-slate-50/50 hover:border-slate-300"
                }`}
              >
                {isEditing ? (
                  <div className="space-y-2.5">
                    <div>
                      <label
                        htmlFor={`edit-title-${req.id}`}
                        className="block text-xs font-medium text-slate-700"
                      >
                        Edit Title
                      </label>
                      <input
                        id={`edit-title-${req.id}`}
                        type="text"
                        value={editTitle}
                        onChange={(e) => setEditTitle(e.target.value)}
                        className="mt-1 w-full rounded-md border border-slate-300 bg-white px-2.5 py-1.5 text-sm text-[#0b192c]"
                      />
                    </div>
                    <div>
                      <label
                        htmlFor={`edit-desc-${req.id}`}
                        className="block text-xs font-medium text-slate-700"
                      >
                        Edit Statement
                      </label>
                      <textarea
                        id={`edit-desc-${req.id}`}
                        rows={2}
                        value={editDescription}
                        onChange={(e) => setEditDescription(e.target.value)}
                        className="mt-1 w-full rounded-md border border-slate-300 bg-white px-2.5 py-1.5 text-sm text-[#0b192c]"
                      />
                    </div>
                    {editError && (
                      <p role="alert" className="text-xs font-medium text-red-700">
                        {editError}
                      </p>
                    )}
                    <p className="text-[11px] text-amber-800">
                      Saving edits marks this item as Human-Edited and removes
                      AI-Confirmed status until re-verified.
                    </p>
                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() => saveEdit(req.id)}
                        className="rounded bg-teal-600 px-2.5 py-1 text-xs font-semibold text-white hover:bg-teal-500"
                      >
                        Save Edit
                      </button>
                      <button
                        type="button"
                        onClick={() => setEditingId(null)}
                        className="rounded border border-slate-300 bg-white px-2.5 py-1 text-xs font-medium text-slate-700 hover:bg-slate-50"
                      >
                        Cancel
                      </button>
                    </div>
                  </div>
                ) : (
                  <>
                    <div className="flex flex-wrap items-start justify-between gap-2">
                      <h3 className="text-sm font-semibold text-[#0b192c]">
                        {req.title}
                      </h3>
                      <div className="flex flex-wrap items-center gap-1.5">
                        {req.humanEdited && (
                          <span className="inline-flex items-center gap-1 rounded-full border border-indigo-300 bg-indigo-50 px-2 py-0.5 text-[11px] font-semibold text-indigo-900">
                            <UserCheck className="h-3 w-3" aria-hidden="true" />
                            {req.origin === "human-added"
                              ? "Human-Added"
                              : "Human-Edited"}
                          </span>
                        )}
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
                          ? `Source (${req.evidence[0].sourceType === "clarification_answer" ? "Clarification" : "Request"}): "${req.evidence[0].quotation}"`
                          : "No supporting source quotation"}
                      </span>

                      <div className="flex flex-wrap items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() => startEditing(req)}
                          className="inline-flex items-center gap-1 rounded-md border border-slate-300 bg-white px-2 py-1 text-xs font-medium text-slate-700 hover:bg-slate-100"
                        >
                          <Pencil className="h-3 w-3" aria-hidden="true" />
                          Edit
                        </button>

                        {canRestore && (
                          <button
                            type="button"
                            onClick={() => onRestoreRequirement(req.id)}
                            className="inline-flex items-center gap-1 rounded-md border border-slate-300 bg-white px-2 py-1 text-xs font-medium text-slate-700 hover:bg-slate-100"
                          >
                            <RotateCcw className="h-3 w-3" aria-hidden="true" />
                            Restore Original
                          </button>
                        )}

                        {req.origin === "human-added" && (
                          <button
                            type="button"
                            onClick={() => onRemoveManualRequirement(req.id)}
                            className="inline-flex items-center gap-1 rounded-md border border-red-200 bg-red-50 px-2 py-1 text-xs font-medium text-red-800 hover:bg-red-100"
                          >
                            <Trash2 className="h-3 w-3" aria-hidden="true" />
                            Remove
                          </button>
                        )}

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
                          {isSelected ? "Inspecting" : "Inspect Evidence"}
                        </button>
                      </div>
                    </div>
                  </>
                )}
              </article>
            );
          })}
        </div>
      )}
    </section>
  );
}
