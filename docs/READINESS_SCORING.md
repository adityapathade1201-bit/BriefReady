# BriefReady Explainable Readiness Scoring (Phase 6)

Implemented in `src/lib/brief/readiness.ts` (`computeExplainableReadiness`).

## Deterministic Formula

```text
Structural Completeness (%) = Math.round((Confirmed Categories / Applicable Categories) * 100)
```

- **8 Evaluated Categories:** Deliverables (`Deliverable`), Functional Requirements (`Feature`), Design Expectations (`Design`), Budget (`Budget`), Timeline (`Deadline`), Technical Constraints (`Constraint`), Acceptance Criteria (`Acceptance criteria`), and Responsibilities & Dependencies (`Responsibility`, `Other`).
- **Category Status Rules:**
  - `Not Applicable`: 0 requirements in a context-dependent category (`Design Expectations`, `Technical Constraints`, `Responsibilities & Dependencies`), or when the entire brief has 0 extracted requirements.
  - `Missing`: `Missing` decision(s) with 0 `Confirmed`, OR 0 items in a core category (`Deliverables`, `Functional Requirements`, `Budget`, `Timeline`, `Acceptance Criteria`) when the brief has scoped requirements.
  - `Needs Clarification`: Any conflict in the category, any `Unclear` requirement, or a mix of `Confirmed` + `Missing`.
  - `Confirmed`: >= 1 `Confirmed` requirement with 0 `Unclear`, 0 `Missing`, and 0 conflicts. Explicit `Exclusions` are tracked separately and do not inflate `Confirmed` categories.
- **Readiness Statuses:** `Verification incomplete`, `Insufficient information`, `Needs clarification`, `Ready for human review`.
- **Integrity Rules:** Requirements are deduplicated by `id` before counting; unverified human edits (`human-edited` downgraded to `Unclear`, `human-added` as `Missing`) never count as `Confirmed`. This score is a structural completeness indicator, not a probability of project success.
