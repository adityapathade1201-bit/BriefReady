# BriefReady Requirement Classification Rules (Phase 2)

Implemented in `src/lib/brief/classify-requirements.ts` and `src/lib/brief/assemble-brief.ts`.

## Classification Matrix

- **Confirmed:**
  - `modality === "Explicit"` (or `"Excluded"` for explicit exclusions stored in `exclusions`, never in `confirmedDeliverables`).
  - Deterministic evidence is uniquely located (`hasUniquelyLocatedEvidence === true`, not `RepeatedMatch`).
  - Semantic verification reports `Supported` with `hasContradiction === false`.
  - No detected category conflict (e.g., incompatible deadlines).

- **Unclear:**
  - Relevant verbatim source quotation exists, AND any of:
    - Modality is `Ambiguous`, `Optional`, or `Conditional`
    - Semantic verification reports `Ambiguous`
    - Source quotation is `RepeatedMatch` (unresolved location)
    - Contradiction detected (`hasContradiction === true` or conflicting single-value category)

- **Missing:**
  - Important project decision absent from the request.
  - Zero fabricated source quotations (`evidence: []`), `verificationResult: "Not applicable"`, marked `To be confirmed`.
  - Deduplicated against singleton categories (`Deadline`, `Budget`, `Design`) already represented in `Confirmed` or `Unclear`.

- **Unsupported:**
  - Fabricated quotation (`evidence.length === 0`) or semantic verification `Unsupported` / `Not applicable`.
  - Excluded from confirmed scope and recorded in `classifications.unsupported`.

## Deliverables Filtering & Readiness

- `confirmedDeliverables` includes **only** `Confirmed` requirements in `Deliverable`, `Feature`, `Design`, `Acceptance criteria`, or `Other`—strictly excluding `Exclusion`, `Constraint`, `Optional`, `Conditional`, `Unclear`, `Missing`, and `Unsupported`.
- Readiness states (`Ready for human review`, `Needs clarification`, `Verification incomplete`) are derived deterministically from unresolved blockers, conflicts, unclear items, and missing decisions—never from arbitrary confidence percentages.
