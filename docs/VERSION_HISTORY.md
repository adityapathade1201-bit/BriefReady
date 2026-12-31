# BriefReady Session Version History (Phase 6)

Implemented in `src/lib/brief/editor-state.ts` and `src/components/workspace/VersionHistoryPanel.tsx`.

## Snapshot Model

- Each `BriefVersionSnapshot` deep-clones (`structuredClone`) `brief`, `conflicts`, `notes`, and `explainableReadiness` so subsequent edits never mutate historical snapshots.
- Snapshots are created on: initial verified analysis (`v1`), accepted client clarification, saved requirement edit, manual requirement add/remove, brief overview save, explicit **Save Revision**, and version restore.
- Retained snapshots are bounded to `MAX_VERSION_SNAPSHOTS = 15` in session memory.
- `compareVersionSnapshots(older, newer)` computes `newlyConfirmed`, `newlyUnclear`, `resolvedQuestionsCount`, and `scoreDelta`.
- `restoreVersionInState(state, versionNumber)` requires user confirmation in the UI and restores the corresponding brief, conflicts, notes, and readiness state.
