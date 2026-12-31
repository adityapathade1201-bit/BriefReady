# Ground-Truth Annotation & Marking Rubric

This rubric defines how each synthetic case in `development.json` and `heldout.json` is annotated *before* running any model evaluation, and how model predictions are scored fairly.

## 1. Classification Rules

### Confirmed (`expectedConfirmed`)
- Explicitly stated, committed positive scope, constraint, budget, deadline, or responsibility in the original request.
- Must have an exact verbatim supporting quotation in the original request (`expectedQuotations`).
- **Ambiguous modifiers**: When a sentence says `"Build a simple landing page"`, the deliverable `"Landing page"` is **Confirmed**, while the ambiguous modifier `"simple"` is **Unclear** (modifier decomposition rule).
- **Optional / Conditional items**: Items introduced with `"maybe"`, `"if budget allows"`, `"nice to have"`, `"possibly"`, or `"depending on..."` are **NEVER** Confirmed.
- **Explicit Exclusions**: Items marked `"no X"`, `"do not include X"`, `"exclude X"`, `"without X"` belong in `expectedExclusions`, NOT positive confirmed deliverables.

### Unclear (`expectedUnclear`)
- Relevant source wording exists, but scope, timeline, style, ownership, or conditionality is ambiguous, subjective, optional, conditional, or contradictory.
- Examples: `"modern design"`, `"ASAP"`, `"simple"`, `"affordable"`, `"maybe add chat"`, `"if time permits"`, `"either React or WordPress"`.

### Missing (`expectedMissing`)
- Important project decision not stated in the request (e.g., budget, exact deadline, target audience/users, hosting/deployment, authentication, acceptance criteria, content ownership).
- Must have **no** fabricated source quotation.
- **Deduplication rule**: If `"Ready ASAP"` is already an Unclear deadline, do not duplicate a separate Missing deadline item for the same decision. However, distinct milestone deadlines (e.g., Phase 1 vs Final Launch) remain separate.

### Exclusions (`expectedExclusions`)
- Explicit out-of-scope statements (`"no mobile app"`, `"no e-commerce"`, `"do not include blog"`).
- Must never appear as positive confirmed deliverables.

### Conflicts (`expectedConflicts`)
- Two incompatible explicit statements in the same request (e.g., `"Launch by May 1"` and `"Launch by July 15"`; `"Budget is $2,000"` and `"Maximum spend is $500"`).

## 2. Scoring & Equivalence Matching

- **Semantic equivalence**: Predicted items match ground-truth items when they capture the same core requirement/decision, even with slightly different phrasing (token/concept overlap + key entity match).
- **Confirmed Precision**: `Correctly Confirmed / Total Predicted Confirmed`. Reported as `undefined` (`N/A`) when `Total Predicted Confirmed === 0`.
- **Confirmed Recall**: `Correctly Confirmed / Total Expected Confirmed`.
- **Unsupported Confirmations**: Predicted Confirmed items whose meaning is NOT explicitly supported by the original request (e.g., invented features, or optional/conditional/excluded items marked Confirmed).
- **Exact Quotation Validity**: Fraction of predicted Confirmed/Unclear quotations that exist verbatim in the original request (case-sensitive or exact substring match).
- **Exclusion Leakage**: Predicted Confirmed positive deliverables that actually correspond to an explicit exclusion.
- **Duplicate Clarification Questions**: Questions targeting the exact same underlying normalized decision (e.g., two questions both asking for overall budget).
- **Human Review Note**: Ground-truth annotations in this repository were authored synthetically by the engineering team before evaluation runs; independent external expert review has not been conducted and is not claimed.
