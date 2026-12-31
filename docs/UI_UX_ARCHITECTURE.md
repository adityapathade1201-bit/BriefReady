# BriefReady UI/UX Architecture (Phase 3)

## Visual Design System

- **Palette:** Deep Navy (`#0b192c`) header & readiness bar, Teal (`#0d9488`) primary actions & evidence highlights, clean off-white (`#f8fafc` / `#ffffff`) content surfaces.
- **Status Semantics:** Green (`Confirmed`), Amber (`Unclear`), Red (`Missing`), Slate (`Exclusion`), always paired with visible text labels and Lucide icons.

## Reusable Component Hierarchy

- `src/components/layout/SiteHeader.tsx` — Compact top navigation bar.
- `src/components/ui/StatusBadge.tsx` — Accessible status badge (`Confirmed`, `Unclear`, `Missing`).
- `src/components/workspace/WorkspaceShell.tsx` — Top-level state coordinator (empty, loading, verified, incomplete verification, error/retry, and stale-result clearing when input is edited).
- `src/components/workspace/RequestInputPanel.tsx` — Multiline input, character counter, length validation, Load Example button (no auto-submit), Clear confirmation dialog, privacy disclosure, and Retry action.
- `src/components/workspace/ReadinessSummaryBar.tsx` — Dynamic counts (`Confirmed`, `Unclear`, `Missing`, `Blockers`, `Conflicts`) and readiness state without fabricated percentages.
- `src/components/requirements/RequirementReviewList.tsx` — Filterable requirement cards (`All`, `Confirmed`, `Unclear`, `Missing`, `Exclusions`) with "Inspect Evidence" selection.
- `src/components/requirements/SourceEvidenceInspector.tsx` — Safe React text rendering (`<mark>` highlights) using server-verified character offsets; handles missing evidence and ambiguous repeated quotations without arbitrary highlighting.
- `src/components/requirements/ConflictInspector.tsx` — Side-by-side conflicting quotations and linked clarification question.
- `src/components/brief/BriefPreviewPanel.tsx` — Read-only hierarchical brief preview (Objective, Confirmed Deliverables, Functional Requirements, Constraints, Exclusions, Pending Decisions, Blockers).
- `src/components/brief/ClarificationQuestionsPanel.tsx` — Questions grouped by `Blocking`, `Important`, and `Refinement`.

## Accessibility & XSS Safety

- Original client request text is rendered purely as React text nodes and `<mark>` spans—never via `dangerouslySetInnerHTML`.
- All interactive controls are keyboard-accessible with visible `:focus-visible` outlines, `aria-pressed` states on filters/inspectors, and `role="alert"` / `aria-live="polite"` regions for errors and loading states.
