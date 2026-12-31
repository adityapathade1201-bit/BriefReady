# BriefReady Explainable Readiness Scoring (Phase 6)

Implemented in `src/lib/brief/readiness.ts` (`computeExplainableReadiness`).

## Deterministic Formula

```text
Structural Completeness (%) = Math.round((Confirmed Categories / Applicable Categories) * 100)
```

- **8 Evaluated Categories:** Deliverables (`Deliverable`), Functional Requirements (`Feature`), Design Expectations (`Design`), Budget (`Budget`), Timeline (`Deadline`), Technical Constraints (`Constraint`), Acceptance Criteria (`Acceptance criteria`), and Responsibilities & Dependencies (`Responsibility`, `Other`).
- **Category Status Rules:**
  - `Not Applicable`: 0 requirements in that category.
  - `Needs Clarification`: Any conflict in the category, any `Unclear` requirement, or a mix of `Confirmed` + `Missing`.
  - `Missing`: `Missing` decision(s) with 0 `Confirmed`.
  - `Confirmed`: >= 1 `Confirmed` requirement with 0 `Unclear`, 0 `Missing`, and 0 conflicts.
- **Readiness Statuses:** `Verification incomplete`, `Insufficient information`, `Needs clarification`, `Ready for human review`.
- **Integrity Rules:** Requirements are deduplicated by `id` before counting; unverified human edits (`human-edited` downgraded to `Unclear`, `human-added` as `Missing`) never count as `Confirmed`. This score is a structural completeness indicator, not a probability of project success.
