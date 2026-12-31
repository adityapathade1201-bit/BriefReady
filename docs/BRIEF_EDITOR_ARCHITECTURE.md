# BriefReady Editor State Architecture (Phase 4)

## State Separation (`src/lib/brief/editor-state.ts`)

`WorkingBriefState` strictly separates:
1. `originalRequest`: Immutable `OriginalProjectRequest` (never mutated).
2. `originalAnalysis`: Immutable `VerifiedAnalyzeSuccessResponse` (preserved for individual requirement restore and full brief reset).
3. `workingBrief`: Editable `StructuredProjectBrief` (cloned from `originalAnalysis.brief`).
4. `notes`: Human-authored brief notes.
5. `clarificationAnswers`: Per-question client answer input, verification state, and proposal acceptance/decline status.
6. `deliverableCompletion`: User-controlled task completion checkboxes (`completed` on `ConfirmedDeliverableItem`) kept strictly separate from requirement verification status.

## Human-Edit Provenance Rules

- Editing an `ai-verified` requirement sets `origin: "human-edited"`, `humanEdited: true`, `editedAt`, and downgrades `Confirmed` items to `Unclear` (`verificationResult: "Ambiguous"`) so human edits never inherit false AI-verified `Confirmed` status.
- Manually adding a requirement sets `origin: "human-added"`, `humanEdited: true`, `status: "Missing"` (pending evidence), `evidence: []`, and never places it in `confirmedDeliverables`.
- `restoreRequirementInState` restores an individual requirement from `originalAnalysis`.
- `resetWorkingBriefInState` resets the entire working brief, notes, conflicts, and clarification state back to `originalAnalysis`.
